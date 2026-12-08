"use client";

import { AlertTriangle, CreditCard, Minus, Plus, Receipt, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  formatInvoiceNumber,
  Input,
  Label,
  ListToolbar,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@datarango/ui";
import { InvoiceBadge } from "@/components/invoice-badge";
import { useTabParam } from "@/hooks/use-tab-param";
import {
  formatDate,
  formatMoney,
  useCancelSubscription,
  useInvoices,
  usePayInvoice,
  usePlans,
  useSeatLedger,
  useSetSeats,
  useSubscribe,
  useSubscription,
  type Invoice,
  type Plan,
  type SeatLedger,
  type Subscription,
} from "@/hooks/billing";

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
  const [tab, setTab] = useTabParam(BILLING_TABS, "overview");
  const canView = usePermission("org.billing.view");
  const canManage = usePermission("org.billing.manage");

  const { data: subscriptionData, isLoading } = useSubscription(canView ? activeOrgId : null);
  const { data: seatData } = useSeatLedger(activeOrgId, canView);
  const { data: invoiceData } = useInvoices(activeOrgId, canView);

  const subscription = subscriptionData?.subscription ?? null;
  const seats = seatData?.seats ?? null;
  const invoices = invoiceData?.invoices ?? [];

  if (!activeOrgId) {
    return (
      <PageLayout title="Billing" subtitle="Pick an organization to see its billing.">
        <p className="text-muted-foreground border-hairline bg-card rounded-xs border px-4 py-8 text-center text-sm">
          No organization selected.
        </p>
      </PageLayout>
    );
  }

  if (!canView) {
    return (
      <PageLayout title="Billing" subtitle="What this organization is paying for.">
        <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
          <p className="text-ink font-medium">You can&apos;t see billing here</p>
          <p className="text-muted-foreground mt-1">
            Viewing billing needs the <code className="font-code text-xs">org.billing.view</code>{" "}
            permission — ask an owner or admin.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="Billing" subtitle="Seats, invoices and what renews when.">
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : subscription === null ? (
        <NoSubscription canManage={canManage} />
      ) : (
        <>
          <StatusBanner subscription={subscription} invoices={invoices} canManage={canManage} />
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="invoices">
                Invoices{invoices.length ? ` (${invoices.length})` : ""}
              </TabsTrigger>
              <TabsTrigger value="plan">Plan &amp; payment</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-5 space-y-4">
              <Summary subscription={subscription} seats={seats} invoices={invoices} />
              {seats && <SeatControl canManage={canManage} seats={seats} />}
            </TabsContent>

            <TabsContent value="invoices" className="mt-5 space-y-4">
              <InvoiceList canManage={canManage} invoices={invoices} />
            </TabsContent>

            <TabsContent value="plan" className="mt-5 space-y-4">
              <PlanDetails subscription={subscription} />
              <PaymentMethods />
              {canManage && !subscription.cancelAtPeriodEnd && <CancelCard />}
            </TabsContent>
          </Tabs>
        </>
      )}
    </PageLayout>
  );
}

const STATUS_LABEL: Record<Subscription["status"], string> = {
  active: "Active",
  pastDue: "Payment overdue",
  suspended: "Suspended",
  cancelled: "Cancelled",
};

const perPeriod = (subscription: Subscription) =>
  `${subscription.kind === "perSeat" ? "per seat / " : ""}${subscription.interval === "yearly" ? "year" : "month"}`;

/** The three things people check first: the plan, seat use, and what's due next. */
const Summary = ({
  subscription,
  seats,
  invoices,
}: {
  subscription: Subscription;
  seats: SeatLedger | null;
  invoices: Invoice[];
}) => {
  const licensed = seats?.licensed ?? subscription.licensedSeats;
  const used = seats?.consumed ?? subscription.consumedSeats;
  const share = licensed > 0 ? Math.min(100, Math.round((used / licensed) * 100)) : 0;
  const due = invoices.filter((i) => i.status === "open" || i.status === "uncollectible");
  const dueTotal = due.reduce((sum, i) => sum + i.totalMinor, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="border-hairline bg-card rounded-xs border p-5">
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <CreditCard className="size-3.5" /> Plan
        </p>
        <p className="font-heading text-ink mt-2 text-xl">{subscription.planName}</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {formatMoney(subscription.unitAmountMinor, subscription.currency)}{" "}
          {perPeriod(subscription)}
        </p>
        <Badge
          className="mt-3"
          appearance="soft"
          tone={
            subscription.status === "active"
              ? "success"
              : subscription.status === "pastDue"
                ? "warning"
                : "danger"
          }
        >
          {subscription.cancelAtPeriodEnd
            ? "Ends at period end"
            : STATUS_LABEL[subscription.status]}
        </Badge>
      </section>

      <section className="border-hairline bg-card rounded-xs border p-5">
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <Users className="size-3.5" /> Seats
        </p>
        <p className="font-heading text-ink mt-2 text-xl">
          {used} <span className="text-muted-foreground text-base">of {licensed} in use</span>
        </p>
        <div
          className="bg-muted mt-3 h-2 overflow-hidden rounded-full"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={licensed}
          aria-valuenow={used}
          aria-label="Seats in use"
        >
          <div
            className={`h-full rounded-full ${share >= 90 ? "bg-warning-solid" : "bg-primary"}`}
            style={{ width: `${share}%` }}
          />
        </div>
        <p className="text-muted-foreground mt-2 text-xs">
          {seats ? `${seats.available} free for new members` : ""}
          {seats?.pendingLicensed != null &&
            ` · ${seats.pendingLicensed} from ${formatDate(seats.renewsOn)}`}
        </p>
      </section>

      <section className="border-hairline bg-card rounded-xs border p-5">
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <Receipt className="size-3.5" /> {due.length ? "Amount due" : "Next renewal"}
        </p>
        <p className="font-heading text-ink mt-2 text-xl">
          {due.length
            ? formatMoney(dueTotal, due[0]!.currency)
            : seats
              ? formatMoney(seats.renewalAmountMinor, seats.currency)
              : formatDate(subscription.currentPeriodEnd)}
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          {due.length
            ? `${due.length} unpaid ${due.length === 1 ? "invoice" : "invoices"}`
            : subscription.cancelAtPeriodEnd
              ? `Ends ${formatDate(subscription.currentPeriodEnd)}`
              : `Renews ${formatDate(subscription.currentPeriodEnd)}`}
        </p>
      </section>
    </div>
  );
};

const PlanDetails = ({ subscription }: { subscription: Subscription }) => (
  <section className="border-hairline bg-card rounded-xs border p-5">
    <h2 className="text-ink text-sm font-medium">Current plan</h2>
    <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <dt className="text-muted-foreground text-xs">Plan</dt>
        <dd className="text-ink mt-0.5">{subscription.planName}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Price</dt>
        <dd className="text-ink mt-0.5">
          {formatMoney(subscription.unitAmountMinor, subscription.currency)}{" "}
          {perPeriod(subscription)}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">This period</dt>
        <dd className="text-ink mt-0.5">
          {formatDate(subscription.currentPeriodStart)} –{" "}
          {formatDate(subscription.currentPeriodEnd)}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Billed</dt>
        <dd className="text-ink mt-0.5">
          {subscription.interval === "yearly" ? "Yearly" : "Monthly"}
        </dd>
      </div>
    </dl>
  </section>
);

/**
 * The dunning banner.
 *
 * <b>The copy is the point.</b> `pastDue` still grants access — that is the
 * entire reason the state exists between current and suspended — so the message
 * must say so plainly. Telling somebody their team has lost access when it
 * hasn't produces exactly the panic the grace period was designed to avoid.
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
  const pay = usePayInvoice();
  const unpaid = invoices.find((i) => i.status === "open" || i.status === "uncollectible");

  if (subscription.status === "active" && !subscription.cancelAtPeriodEnd) {
    return null;
  }

  if (subscription.cancelAtPeriodEnd) {
    return (
      <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
        <p className="text-ink font-medium">
          Cancelled — active until {formatDate(subscription.currentPeriodEnd)}
        </p>
        <p className="text-muted-foreground mt-1">
          This period is paid for, so nothing changes until then. Members keep their access and
          their seats for the rest of it.
        </p>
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
      <p className="text-ink flex items-center gap-2 font-medium">
        <AlertTriangle className={`size-4 ${suspended ? "text-danger" : "text-warning"}`} />
        {suspended ? "Subscription suspended" : "Payment didn't go through"}
      </p>
      <p className="text-muted-foreground mt-1">
        {suspended ? (
          <>
            We tried four times over a fortnight and couldn&apos;t collect, so seat access has
            stopped. Paying the outstanding invoice reinstates it immediately — nobody has to be
            re-invited, and courses your members already started stay theirs.
          </>
        ) : (
          <>
            <strong className="text-ink">Your members keep working.</strong> Nothing has been
            switched off — we&apos;ll retry automatically over the next two weeks, and paying now
            stops the retries.
          </>
        )}
      </p>

      {canManage && unpaid && (
        <Button
          className="mt-3"
          disabled={pay.isPending}
          onClick={() => pay.mutate({ invoiceId: unpaid.id })}
          size="sm"
          variant="outline"
        >
          {pay.isPending ? "Retrying…" : `Retry ${formatMoney(unpaid.totalMinor, unpaid.currency)}`}
        </Button>
      )}
    </div>
  );
};

const NoSubscription = ({ canManage }: { canManage: boolean }) => {
  const { data } = usePlans("business");
  const subscribe = useSubscribe();
  const [seats, setSeats] = useState("5");

  const plans = data?.plans ?? [];
  const seatCount = Number(seats);
  const valid = Number.isInteger(seatCount) && seatCount >= 1;

  return (
    <>
      <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
        <p className="text-ink font-medium">This organization is on the free tier</p>
        <p className="text-muted-foreground mt-1">
          Members can join and learn freely. A paid plan licenses seats — a seat is consumed per
          active membership, and joiners take a free one whenever the org has spare capacity.
        </p>
      </div>

      {!canManage ? (
        <p className="text-muted-foreground border-hairline bg-card rounded-xs border px-4 py-8 text-center text-sm">
          Starting a subscription needs{" "}
          <code className="font-code text-xs">org.billing.manage</code>.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard
              key={plan.code}
              onSubscribe={() => subscribe.mutate({ planCode: plan.code, seats: seatCount })}
              pending={subscribe.isPending}
              plan={plan}
              seatInput={
                plan.kind === "perSeat" ? (
                  <div className="w-24 space-y-1.5">
                    <Label htmlFor={`seats-${plan.code}`}>Seats</Label>
                    <Input
                      id={`seats-${plan.code}`}
                      min={1}
                      onChange={(e) => setSeats(e.target.value)}
                      type="number"
                      value={seats}
                    />
                  </div>
                ) : null
              }
              valid={plan.kind !== "perSeat" || valid}
            />
          ))}
        </div>
      )}
    </>
  );
};

const PlanCard = ({
  plan,
  seatInput,
  valid,
  pending,
  onSubscribe,
}: {
  plan: Plan;
  seatInput: React.ReactNode;
  valid: boolean;
  pending: boolean;
  onSubscribe: () => void;
}) => (
  <div className="border-hairline bg-card flex flex-col gap-3 rounded-xs border p-4">
    <div>
      <h2 className="font-heading text-ink text-lg">{plan.name}</h2>
      <p className="text-muted-foreground mt-0.5 text-sm">{plan.description}</p>
    </div>
    <p className="text-ink mono-data text-xl">
      {formatMoney(plan.unitAmountMinor, plan.currency)}
      <span className="text-muted-foreground ml-1 text-sm">
        {plan.kind === "perSeat" ? "per seat / " : ""}
        {plan.interval === "yearly" ? "year" : "month"}
      </span>
    </p>
    {seatInput}
    <Button className="mt-auto" disabled={!valid || pending} onClick={onSubscribe}>
      {pending ? "Starting…" : "Choose plan"}
    </Button>
  </div>
);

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
  const setSeats = useSetSeats();
  const [value, setValue] = useState(String(seats.licensed));

  useEffect(() => {
    setValue(String(seats.pendingLicensed ?? seats.licensed));
  }, [seats.licensed, seats.pendingLicensed]);

  const next = Number(value);
  const valid = Number.isInteger(next) && next >= 0;
  const changed = valid && next !== (seats.pendingLicensed ?? seats.licensed);
  const belowConsumed = valid && next < seats.consumed;

  return (
    <div className="border-hairline bg-card rounded-xs border p-5">
      <div className="mb-3 flex items-center gap-2">
        <Users className="text-muted-foreground size-4" strokeWidth={1.5} />
        <h2 className="text-ink text-sm font-medium">Change seats</h2>
        <span className="text-muted-foreground text-xs">
          {seats.consumed} of {seats.licensed} in use
        </span>
      </div>

      {canManage ? (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <Button
              aria-label="One fewer seat"
              disabled={!valid || next <= 0}
              onClick={() => setValue(String(Math.max(0, next - 1)))}
              size="sm"
              variant="outline"
            >
              <Minus className="size-3.5" />
            </Button>
            <div className="w-24 space-y-1.5">
              <Label htmlFor="licensed-seats">Licensed</Label>
              <Input
                id="licensed-seats"
                min={0}
                onChange={(e) => setValue(e.target.value)}
                type="number"
                value={value}
              />
            </div>
            <Button
              aria-label="One more seat"
              disabled={!valid}
              onClick={() => setValue(String(next + 1))}
              size="sm"
              variant="outline"
            >
              <Plus className="size-3.5" />
            </Button>
            <Button
              disabled={!changed || belowConsumed || setSeats.isPending}
              onClick={() => setSeats.mutate({ seats: next })}
              size="sm"
            >
              {setSeats.isPending ? "Saving…" : "Update seats"}
            </Button>
          </div>

          <p className="text-muted-foreground mt-2 text-xs">
            {belowConsumed ? (
              <span className="text-danger">
                {seats.consumed} seat{seats.consumed === 1 ? " is" : "s are"} in use. Remove members
                before reducing below that.
              </span>
            ) : next > seats.licensed ? (
              <>Adding seats takes effect now, charged pro-rata for the rest of this period.</>
            ) : next < seats.licensed ? (
              <>
                Reducing takes effect on {formatDate(seats.renewsOn)}. The seats you have are paid
                for until then, so nobody loses one early.
              </>
            ) : (
              <>
                Adding takes effect immediately and is prorated; reducing applies at renewal on{" "}
                {formatDate(seats.renewsOn)}.
              </>
            )}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground text-xs">
          Changing seats needs <code className="font-code">org.billing.manage</code>.
        </p>
      )}

      {seats.pendingLicensed != null && (
        <p className="text-muted-foreground border-hairline mt-3 border-t pt-3 text-xs">
          Queued: dropping to <strong className="text-ink">{seats.pendingLicensed}</strong> seats on{" "}
          {formatDate(seats.renewsOn)} — {formatMoney(seats.renewalAmountMinor, seats.currency)} at
          renewal.
        </p>
      )}
    </div>
  );
};

const InvoiceList = ({ invoices, canManage }: { invoices: Invoice[]; canManage: boolean }) => {
  const pay = usePayInvoice();
  const router = useRouter();
  const [status, setStatus] = useState<string[]>([]);
  const rows = invoices.filter((i) => status.length === 0 || status.includes(i.status));

  if (invoices.length === 0) {
    return (
      <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
        <Receipt className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
        <p className="font-heading text-ink mt-3 text-lg">No invoices yet</p>
        <p className="text-muted-foreground mt-1 text-sm">The first one is issued at renewal.</p>
      </div>
    );
  }

  return (
    <>
      <ListToolbar
        filters={[
          {
            key: "status",
            label: "Status",
            options: [
              { value: "open", label: "Due" },
              { value: "uncollectible", label: "Unpaid" },
              { value: "paid", label: "Paid" },
              { value: "noCharge", label: "No charge" },
              { value: "void", label: "Void" },
            ],
            value: status,
            multiple: true,
            onChange: setStatus,
          },
        ]}
      />
      <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead className="min-w-48">Period</TableHead>
              <TableHead>Issued</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((invoice) => (
              <TableRow
                className="cursor-pointer"
                key={invoice.id}
                onClick={() => router.push(`/billing/invoices/${invoice.id}`)}
              >
                <TableCell className="mono-data whitespace-nowrap">
                  {formatInvoiceNumber(invoice.number)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {formatDate(invoice.issuedAt)}
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {invoice.paidAt
                    ? `Paid ${formatDate(invoice.paidAt)}`
                    : formatDate(invoice.dueOn)}
                </TableCell>
                <TableCell>
                  <InvoiceBadge status={invoice.status} />
                </TableCell>
                <TableCell className="text-ink mono-data text-right font-medium whitespace-nowrap">
                  {formatMoney(invoice.totalMinor, invoice.currency)}
                </TableCell>
                <TableCell className="text-right">
                  {canManage &&
                    (invoice.status === "open" || invoice.status === "uncollectible") && (
                      <Button
                        disabled={pay.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          pay.mutate({ invoiceId: invoice.id });
                        }}
                        size="sm"
                        variant="outline"
                      >
                        Pay
                      </Button>
                    )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
};

/**
 * Payment methods.
 *
 * <b>Says what is true rather than showing an empty card list.</b> No payment
 * provider is connected yet — billing runs against a development provider that
 * collects everything — so there is no card on file to display, and a "no cards
 * added" empty state would imply somebody could add one. The confirmed shape is
 * Paystack for NGN and Stripe for everything else, behind an interface that is
 * already wired; what is missing is the API keys and the two adapters.
 */
const PaymentMethods = () => (
  <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
    <p className="text-ink flex items-center gap-2 font-medium">
      <CreditCard className="text-muted-foreground size-4" strokeWidth={1.5} />
      Payment methods aren&apos;t connected yet
    </p>
    <p className="text-muted-foreground mt-1">
      Invoices are issued, collected and chased on the real schedule, but against a development
      processor — so there is no card on file to show you, and nothing here is charging anyone. Card
      and bank details arrive with the payment provider.
    </p>
  </div>
);

const CancelCard = () => {
  const cancel = useCancelSubscription();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="border-hairline bg-card rounded-xs border p-5">
      <h2 className="text-ink text-sm font-medium">Cancel subscription</h2>
      <p className="text-muted-foreground mt-1 text-xs">
        Cancelling stops the next renewal. This period is already paid for, so members keep their
        seats and their access until {""}
        it ends — cancelling is never a way to lose something you have bought.
      </p>

      {confirming ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(undefined, { onSuccess: () => setConfirming(false) })}
            size="sm"
            variant="destructive"
          >
            {cancel.isPending ? "Cancelling…" : "Yes, cancel at period end"}
          </Button>
          <Button onClick={() => setConfirming(false)} size="sm" variant="ghost">
            Keep it
          </Button>
        </div>
      ) : (
        <Button className="mt-3" onClick={() => setConfirming(true)} size="sm" variant="outline">
          Cancel subscription
        </Button>
      )}
    </div>
  );
};
