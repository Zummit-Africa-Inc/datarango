"use client";

import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Skeleton,
  createColumns,
  type Column,
} from "@datarango/ui";

import { Field } from "@/components/form";
import { formatDate } from "@/components/people-ui";
import { ReasonDialog } from "@/components/reason-dialog";
import { useLearnerCounts } from "@/hooks/metrics";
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
import { useClawback, useStaffUserWallet } from "@/hooks/rewards";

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

      <section className="space-y-2">
        <h2 className="text-foreground text-sm font-medium">Payments</h2>
        <DataTable
          columns={purchaseColumns({
            onRestore: canManage
              ? (purchase) => setDialog({ type: "restore", purchase })
              : undefined,
            onRefund: canRefund ? (purchase) => setDialog({ type: "refund", purchase }) : undefined,
          })}
          data={purchases}
          total={purchases.length}
          pageSize={Math.max(purchases.length, 1)}
          onPageChange={() => undefined}
          showPageSizeChange={false}
          empty={{ title: "They haven't bought anything." }}
        />
      </section>

      {data.history.length > 0 && (
        <section className="border-border bg-card rounded-xs border p-5">
          <h2 className="text-foreground mb-2 text-sm font-medium">Payment changes by staff</h2>
          <ul className="divide-border divide-y text-sm">
            {data.history.map((h) => (
              <li key={`${h.at}-${h.action}`} className="py-2">
                <p className="text-foreground">{BILLING_ACTION[h.action] ?? h.action}</p>
                <p className="text-muted-foreground text-xs">
                  {new Date(h.at).toLocaleString()}. {h.reason}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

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
    return (
      <ReasonDialog
        title={`Refund ${formatMoney(purchase.amountMinor, purchase.currency)} to ${name}?`}
        description={
          purchase.kind === "plan"
            ? "The whole payment goes back to their card. If it paid for the current period, their plan ends now."
            : purchase.kind === "course"
              ? "The whole payment goes back to their card and they lose the course."
              : "The whole payment goes back to their card and the tokens are taken out of their wallet."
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
        cell: ({ row }) =>
          row.original.courseId ? (
            <Link
              href={`/courses/${row.original.courseId}`}
              className="text-foreground font-medium hover:underline"
            >
              {row.original.name}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{row.original.name}</span>
          ),
      },
      {
        id: "amount",
        header: "Amount",
        enableSorting: false,
        cell: ({ row }) => formatMoney(row.original.amountMinor, row.original.currency),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const status = PURCHASE_STATUS[row.original.status];
          return (
            <Badge tone={status?.tone ?? "neutral"}>{status?.label ?? row.original.status}</Badge>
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

/** Their enrolments, and their tokens with a way to take some back. */
export const UserLearning = ({ userId, name }: { userId: string; name: string }) => {
  const canSeeWallet = useStaffPermission("rewards:flags:view");
  const canTake = useStaffPermission("rewards:tokens:clawback");
  const { data: learning } = useLearnerCounts([userId], true);
  const { data: wallet } = useStaffUserWallet(canSeeWallet ? userId : null);
  const clawback = useClawback();
  const [taking, setTaking] = useState(false);
  const [amount, setAmount] = useState("");
  const counts = learning?.learners.find((l) => l.userId === userId);
  const tokens = Number(amount);
  const balance = wallet?.balance ?? 0;
  const valid = Number.isInteger(tokens) && tokens > 0 && tokens <= balance;

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground mb-2 text-sm font-medium">Learning and tokens</h2>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">
          {counts
            ? `${counts.enrolments} courses, ${counts.completed} completed. Last active ${formatDate(counts.lastActivityAt)}.`
            : "Not enrolled in any course."}
          {wallet && ` ${balance.toLocaleString()} tokens in their wallet.`}
        </p>
        {canTake && wallet && balance > 0 && (
          <Button size="sm" variant="outline" onClick={() => setTaking(true)}>
            Take back tokens
          </Button>
        )}
      </div>
      {taking && (
        <ReasonDialog
          title={`Take tokens back from ${name}?`}
          description="For tokens they shouldn't have been given. This doesn't refund any money."
          confirmLabel="Hold to take back"
          destructive
          disabled={!valid}
          pending={clawback.isPending}
          onConfirm={(reason) =>
            clawback.mutate(
              { userId, amount: tokens, reason },
              {
                onSuccess: () => {
                  setTaking(false);
                  setAmount("");
                },
              },
            )
          }
          onClose={() => setTaking(false)}
        >
          <Field
            label="Tokens"
            htmlFor="take-tokens"
            hint={`They have ${balance.toLocaleString()}.`}
          >
            <Input
              id="take-tokens"
              type="number"
              min={1}
              max={balance}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        </ReasonDialog>
      )}
    </section>
  );
};
