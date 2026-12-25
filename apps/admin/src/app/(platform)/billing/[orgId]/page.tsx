"use client";

import { ArrowLeft, ExternalLink, Send } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  cn,
  comparePrices,
  ConfirmDestructive,
  createColumns,
  DataTable,
  formatInvoiceNumber,
  Input,
  Label,
  PageLayout,
  PropertyList,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  subscriptionStatusTone,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ChangeHistory } from "@/components/change-history";
import { ExportButton } from "@/components/export-button";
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

  return (
    <PageLayout title="Organization billing" subtitle="Subscription, negotiated price and history.">
      <Link
        href="/billing"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Billing operations
      </Link>
      {canView ? (
        <OrgBilling orgId={orgId} />
      ) : (
        <Notice
          title="You can't see billing"
          body="This needs the billing:organization:view permission."
        />
      )}
    </PageLayout>
  );
}

const OrgBilling = ({ orgId }: { orgId: string }) => {
  const canManage = useStaffPermission("billing:organization:manage");
  const canPrice = useStaffPermission("billing:pricing:override");
  const canSeeOrg = useStaffPermission("orgs:organizations:view");
  const { data: org } = usePlatformOrg(orgId, canSeeOrg);
  const { data, isLoading, error } = useOrgBilling(orgId);

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) {
    return <Notice title="Couldn't load billing" body={error?.message ?? "Try again."} />;
  }

  const sub = data.subscription;
  const activeOverride = data.overrides.find((o) => o.active);

  return (
    <div className="space-y-6">
      <div className="border-border bg-card rounded-xs border p-5">
        <p className="font-display text-foreground text-xl">{org?.org.name ?? "Organization"}</p>
        <p className="text-muted-foreground font-mono text-xs">{orgId}</p>
      </div>

      {sub ? (
        <Subscription sub={sub} />
      ) : (
        <section className="border-border bg-card rounded-xs border p-5">
          <h2 className="text-foreground text-sm font-medium">No subscription</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            This organization isn&apos;t subscribed to a plan.
          </p>
          {canManage && <SubscribeForm orgId={orgId} />}
        </section>
      )}

      {sub && canPrice && (
        <PriceOverrideForm
          orgId={orgId}
          currency={sub.currency}
          hasOverride={!!activeOverride}
          // What the organization would pay per seat without a negotiated
          // price: the active override remembers it; otherwise it is the
          // subscription's own rate.
          standardUnitAmountMinor={activeOverride?.standardUnitAmountMinor ?? sub.unitAmountMinor}
          seats={sub.licensedSeats}
          interval={sub.interval}
        />
      )}

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        <h2 className="text-foreground px-4 pt-4 text-sm font-medium">Negotiated prices</h2>
        {data.overrides.length === 0 ? (
          <p className="text-muted-foreground px-4 pt-1 pb-4 text-sm">None ever set.</p>
        ) : (
          <div className="p-4 pt-3">
            <OverrideTable overrides={data.overrides} />
          </div>
        )}
      </section>

      <Invoices orgId={orgId} canSend={canManage} />

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        <h2 className="text-foreground px-4 pt-4 text-sm font-medium">Billing history</h2>
        {data.audit.length === 0 ? (
          <p className="text-muted-foreground px-4 pt-1 pb-4 text-sm">Nothing recorded yet.</p>
        ) : (
          <div className="p-4 pt-3">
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
          </div>
        )}
      </section>
    </div>
  );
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
                <Badge tone="neutral">{o.revokedAt ? "Removed" : "Ended"}</Badge>
              ),
          },
        ] satisfies Column<PriceOverride>[],
      }),
    [],
  );
  return <DataTable columns={columns} data={paged.rows} {...paged.table} />;
};

const Subscription = ({ sub }: { sub: OrgSubscription }) => (
  <section className="border-border bg-card rounded-xs border p-5">
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <h2 className="text-foreground text-sm font-medium">{sub.planName}</h2>
      <Badge tone={subscriptionStatusTone(sub.status)}>
        {SUBSCRIPTION_STATUS_LABEL[sub.status as SubscriptionStatus] ?? sub.status}
      </Badge>
      {sub.priceSource === "override" && <Badge tone="primary">Negotiated price</Badge>}
      {sub.cancelAtPeriodEnd && <Badge tone="warning">Cancels at period end</Badge>}
    </div>
    <PropertyList
      items={[
        {
          label: "Price per seat",
          value: `${formatMoney(sub.unitAmountMinor, sub.currency)} / ${sub.interval}`,
        },
        { label: "Seats", value: `${sub.consumedSeats} used of ${sub.licensedSeats}` },
        {
          label: "Current period",
          value: `${formatDate(sub.currentPeriodStart)} – ${formatDate(sub.currentPeriodEnd)}`,
        },
      ]}
    />
  </section>
);

const SubscribeForm = ({ orgId }: { orgId: string }) => {
  const { data } = useBillingPlans();
  const subscribe = useSubscribeOrg();
  const plans = (data?.plans ?? []).filter((p) => p.audience !== "consumer");
  const [planCode, setPlanCode] = useState("");
  const [seats, setSeats] = useState("10");
  const seatCount = Number.parseInt(seats, 10);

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
      <div className="space-y-1.5">
        <Label htmlFor="seats">Seats</Label>
        <Input
          id="seats"
          inputMode="numeric"
          value={seats}
          onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))}
        />
      </div>
      <Button type="submit" disabled={!planCode || !(seatCount > 0) || subscribe.isPending}>
        Subscribe
      </Button>
    </form>
  );
};

/** The shortest reason the billing service accepts for setting or removing an override. */
const OVERRIDE_REASON_MIN = 10;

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
  const comparison = minor > 0 ? comparePrices(standardUnitAmountMinor, minor, seats) : null;
  // What the service said about the override it just saved. Non-blocking: the
  // price is in force; these are for staff to check it against the deal.
  const savedWarnings = (set.data?.warnings ?? [])
    .map((code) => OVERRIDE_WARNINGS[code])
    .filter((key) => key !== undefined);
  const signed = (value: number) =>
    `${value < 0 ? "−" : value > 0 ? "+" : ""}${formatMoney(Math.abs(value), currency)}`;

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
      {comparison && (
        <div className="border-border rounded-xs border p-4">
          <h3 className="text-foreground text-xs font-medium">{t("compareTitle")}</h3>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-muted-foreground text-xs">
                <th className="py-1 text-start font-normal" />
                <th className="py-1 text-end font-normal">{t("standard")}</th>
                <th className="py-1 text-end font-normal">{t("negotiated")}</th>
                <th className="py-1 text-end font-normal">{t("difference")}</th>
              </tr>
            </thead>
            <tbody className="mono-data">
              <tr>
                <th className="text-muted-foreground py-1 text-start text-xs font-normal">
                  {t("perSeat")}
                </th>
                <td className="py-1 text-end">{formatMoney(standardUnitAmountMinor, currency)}</td>
                <td className="py-1 text-end">{formatMoney(minor, currency)}</td>
                <td className="py-1 text-end">
                  {signed(comparison.differencePerSeatMinor)}
                  {comparison.percent !== null &&
                    ` (${comparison.percent > 0 ? "+" : ""}${comparison.percent}%)`}
                </td>
              </tr>
              <tr>
                <th className="text-muted-foreground py-1 text-start text-xs font-normal">
                  {t("periodTotal", { seats, interval })}
                </th>
                <td className="py-1 text-end">
                  {formatMoney(comparison.standardTotalMinor, currency)}
                </td>
                <td className="py-1 text-end">
                  {formatMoney(comparison.negotiatedTotalMinor, currency)}
                </td>
                <td className="py-1 text-end">{signed(comparison.differenceTotalMinor)}</td>
              </tr>
            </tbody>
          </table>
          {comparison.moreThanHalfOff && (
            <p className="text-warning mt-2 text-xs" role="status">
              {t("warnHalfOff")}
            </p>
          )}
        </div>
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
