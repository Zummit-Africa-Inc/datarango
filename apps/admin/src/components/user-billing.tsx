"use client";

import { History, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  PagedList,
  PagedTable,
  Label,
  RadioGroup,
  RadioGroupItem,
  Skeleton,
  SubTabs,
  createColumns,
  type Column,
} from "@datarango/ui";

import { formatDate } from "@/components/people-ui";
import { ReasonDialog } from "@/components/reason-dialog";
import { formatMoney } from "@/hooks/operations";
import {
  purchasesOf,
  useEndPersonPlan,
  usePersonBilling,
  useRefundPurchase,
  useRestorePurchase,
  type PersonSubscription,
  type Purchase,
} from "@/hooks/person-billing";

const PLAN_STATUS: Record<
  PersonSubscription["status"],
  { label: string; tone: "success" | "warning" | "danger" | "neutral" }
> = {
  active: { label: "Active", tone: "success" },
  pastDue: { label: "Payment overdue", tone: "warning" },
  suspended: { label: "On hold, unpaid", tone: "danger" },
  incomplete: { label: "Not paid, no access", tone: "neutral" },
  cancelled: { label: "Ended", tone: "neutral" },
};

const PURCHASE_STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> =
  {
    paid: { label: "Paid", tone: "success" },
    refunded: { label: "Refunded", tone: "neutral" },
    void: { label: "Void", tone: "neutral" },
    declined: { label: "Declined", tone: "warning" },
    pending: { label: "Not paid", tone: "warning" },
    open: { label: "Not paid", tone: "warning" },
    uncollectible: { label: "Not collected", tone: "warning" },
  };

type Dialog =
  | { type: "restore" | "refund"; purchase: Purchase }
  | { type: "restorePlan" }
  | { type: "endPlan" };

/** Their plan and everything they paid for, with restore and refund. */
export const UserPayments = ({ userId, name }: { userId: string; name: string }) => {
  const canView = useStaffPermission("billing:people:view");
  const canManage = useStaffPermission("billing:people:manage");
  const canRefund = useStaffPermission("billing:people:refund");
  const { data, isLoading, error, refetch } = usePersonBilling(userId, canView);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  if (!canView) return null;
  if (isLoading) return <Skeleton skeleton="list" rows={3} />;
  if (!data) {
    return (
      <section className="border-border bg-card flex flex-wrap items-center gap-3 rounded-xs border p-5 text-sm">
        <p>Payments didn't load. {error?.message}</p>
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </section>
    );
  }

  const plan = data.subscription;
  const purchases = purchasesOf(data);

  return (
    <>
      <section className="border-border bg-card rounded-xs border p-5">
        <h2 className="text-foreground mb-2 text-sm font-medium">Plan</h2>
        {plan ? (
          <div className="flex flex-wrap items-start justify-between gap-3 text-sm">
            <div>
              <p className="text-foreground flex flex-wrap items-center gap-2">
                {plan.planName}
                <Badge tone={PLAN_STATUS[plan.status].tone}>{PLAN_STATUS[plan.status].label}</Badge>
              </p>
              <p className="text-muted-foreground mt-1">
                {formatMoney(plan.unitAmountMinor, plan.currency)}{" "}
                {plan.interval === "yearly" ? "a year" : "a month"}
                {plan.status === "incomplete"
                  ? ". They opened the payment page but haven't paid."
                  : `. ${plan.cancelAtPeriodEnd ? "Ends" : "Renews"} on ${formatDate(plan.currentPeriodEnd)}.`}
              </p>
              {plan.currentPeriodStart && plan.status !== "incomplete" && (
                <p className="text-muted-foreground mt-1">
                  Current period started {formatDate(plan.currentPeriodStart)}.
                </p>
              )}
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDialog({ type: "restorePlan" })}
                >
                  Restore access
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDialog({ type: "endPlan" })}>
                  End plan
                </Button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">No paid plan.</p>
        )}
      </section>

      <SubTabs
        tabs={[
          {
            value: "payments",
            label: "Payments",
            icon: ReceiptText,
            count: purchases.length,
            content: (
              <PagedTable
                columns={purchaseColumns({
                  onRestore: canManage
                    ? (purchase) => setDialog({ type: "restore", purchase })
                    : undefined,
                  onRefund: canRefund
                    ? (purchase) => setDialog({ type: "refund", purchase })
                    : undefined,
                })}
                data={purchases}
                empty={{ title: "They haven't bought anything." }}
              />
            ),
          },
          {
            value: "changes",
            label: "Changes by staff",
            icon: History,
            count: data.history.length,
            content: (
              <section className="border-border bg-card rounded-xs border p-5">
                <h2 className="text-foreground mb-2 text-sm font-medium">
                  Payment changes by staff
                </h2>
                {data.history.length ? (
                  <PagedList items={data.history} itemKey={(h) => `${h.at}-${h.action}`}>
                    {(h) => (
                      <>
                        <p className="text-foreground">{BILLING_ACTION[h.action] ?? h.action}</p>
                        <p className="text-muted-foreground text-xs">
                          {new Date(h.at).toLocaleString()}. {h.reason}
                        </p>
                      </>
                    )}
                  </PagedList>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Staff haven&apos;t changed anything.
                  </p>
                )}
              </section>
            ),
          },
        ]}
      />

      {dialog && (
        <PaymentDialog
          userId={userId}
          name={name}
          plan={plan}
          dialog={dialog}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
};

const BILLING_ACTION: Record<string, string> = {
  "purchase.restored": "Purchase restored",
  "payment.refunded": "Payment refunded",
  "plan.ended": "Plan set to end",
  "plan.ended_now": "Plan ended",
};

const PaymentDialog = ({
  userId,
  name,
  plan,
  dialog,
  onClose,
}: {
  userId: string;
  name: string;
  plan: PersonSubscription | null;
  dialog: Dialog;
  onClose: () => void;
}) => {
  const restore = useRestorePurchase();
  const refund = useRefundPurchase();
  const end = useEndPersonPlan();
  const [when, setWhen] = useState<"later" | "now">("later");

  if (dialog.type === "endPlan") {
    // Nothing was paid for, so there is no period to see out.
    const unpaid = plan?.status === "incomplete";
    const now = unpaid || when === "now";
    return (
      <ReasonDialog
        title={`End ${name}'s plan?`}
        description={
          unpaid
            ? "They never paid for it. If they pay on the old page later, the money is sent back."
            : "Nothing is refunded. To give money back, refund the invoice instead."
        }
        confirmLabel="Hold to end plan"
        destructive
        pending={end.isPending}
        onConfirm={(reason) => end.mutate({ userId, now, reason }, { onSuccess: onClose })}
        onClose={onClose}
      >
        {!unpaid && (
          <RadioGroup
            value={when}
            onValueChange={(v) => setWhen(v as "later" | "now")}
            className="grid gap-2"
            aria-label="When to end it"
          >
            {(
              [
                [
                  "later",
                  `On ${formatDate(plan?.currentPeriodEnd)}`,
                  "They keep what they have paid for.",
                ],
                ["now", "Now", "They lose access straight away."],
              ] as const
            ).map(([value, label, hint]) => (
              <Label
                key={value}
                htmlFor={`end-${value}`}
                className="border-border flex cursor-pointer items-start gap-2 rounded-xs border p-3 font-normal"
              >
                <RadioGroupItem id={`end-${value}`} value={value} className="mt-0.5" />
                <span>
                  <span className="text-foreground block">{label}</span>
                  <span className="text-muted-foreground block text-xs">{hint}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        )}
      </ReasonDialog>
    );
  }

  if (dialog.type === "refund") {
    const { purchase } = dialog;
    const returned = purchase.returnedMinor ?? 0;
    const goes = returned > 0 ? "The rest of the payment goes" : "The whole payment goes";
    return (
      <ReasonDialog
        title={`Refund ${formatMoney(purchase.amountMinor - returned, purchase.currency)} to ${name}?`}
        description={
          purchase.kind === "plan"
            ? `${goes} back to their card. If it paid for the current period, their plan ends now.`
            : purchase.kind === "course"
              ? `${goes} back to their card and they lose the course.`
              : `${goes} back to their card and the tokens are taken out of their wallet.`
        }
        confirmLabel="Hold to refund"
        destructive
        pending={refund.isPending}
        onConfirm={(reason) =>
          refund.mutate(
            { userId, kind: purchase.kind, id: purchase.id, reason },
            { onSuccess: onClose },
          )
        }
        onClose={onClose}
      />
    );
  }

  const target =
    dialog.type === "restore"
      ? { kind: dialog.purchase.kind, id: dialog.purchase.id }
      : { kind: "plan" as const };
  return (
    <ReasonDialog
      title={dialog.type === "restore" ? "Restore this purchase?" : `Restore ${name}'s plan?`}
      description="For something they paid for and didn't get. We check with Paystack first, so nothing is given that wasn't paid for, or given twice."
      confirmLabel="Check and restore"
      pending={restore.isPending}
      onConfirm={(reason) => restore.mutate({ userId, ...target, reason }, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
};

const purchaseColumns = ({
  onRestore,
  onRefund,
}: {
  onRestore?: (purchase: Purchase) => void;
  onRefund?: (purchase: Purchase) => void;
}) =>
  createColumns<Purchase>({
    columns: [
      {
        id: "what",
        header: "What",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            {row.original.courseId ? (
              <Link
                href={`/courses/${row.original.courseId}`}
                className="text-foreground font-medium hover:underline"
              >
                {row.original.name}
              </Link>
            ) : (
              <span className="text-foreground font-medium">{row.original.name}</span>
            )}
            {row.original.detail && (
              <span className="text-muted-foreground block text-xs">{row.original.detail}</span>
            )}
          </div>
        ),
      },
      {
        id: "amount",
        header: "Amount",
        enableSorting: false,
        cell: ({ row: { original: p } }) => (
          <div>
            {formatMoney(p.amountMinor, p.currency)}
            {!!p.returnedMinor && (
              <span className="text-muted-foreground block text-xs">
                {formatMoney(p.returnedMinor, p.currency)} sent back
              </span>
            )}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const status = PURCHASE_STATUS[row.original.status];
          return (
            <div>
              <Badge tone={status?.tone ?? "neutral"}>{status?.label ?? row.original.status}</Badge>
              {row.original.failure && (
                <span className="text-muted-foreground mt-1 block max-w-56 text-xs whitespace-normal">
                  {row.original.failure}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "at",
        header: "Date",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDate(row.original.at)}</span>
        ),
      },
      {
        id: "paidAt",
        header: "Paid",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.paidAt ? formatDate(row.original.paidAt) : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            {onRestore && row.original.canRestore && (
              <Button size="sm" variant="ghost" onClick={() => onRestore(row.original)}>
                Restore
              </Button>
            )}
            {onRefund && row.original.canRefund && (
              <Button size="sm" variant="ghost" onClick={() => onRefund(row.original)}>
                Refund
              </Button>
            )}
          </div>
        ),
      },
    ] satisfies Column<Purchase>[],
  });
