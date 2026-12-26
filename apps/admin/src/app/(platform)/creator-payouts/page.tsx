"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  HoldToConfirmButton,
  Input,
  PageLayout,
  Skeleton,
  TabList,
  createColumns,
  findCountry,
  formatMoney,
  toast,
  useClientPage,
  useTabParam,
  type Column,
} from "@datarango/ui";

import { formatDate } from "@/components/people-ui";
import {
  PAGE_SIZE,
  useCheckCreatorPayout,
  useCreatorPayouts,
  useMarkCreatorPaid,
  useRejectCreatorPayout,
  useSendCreatorPayout,
  type CreatorPayout,
  type CreatorPayoutStatus,
} from "@/hooks/creator-payouts";

const TABS = ["open", "closed"] as const;

const STATUS: Record<
  CreatorPayoutStatus,
  { label: string; variant: "outline" | "success" | "destructive" }
> = {
  requested: { label: "Waiting", variant: "outline" },
  sending: { label: "Being sent", variant: "outline" },
  paid: { label: "Paid", variant: "success" },
  rejected: { label: "Declined", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
  failed: { label: "Failed", variant: "destructive" },
};

/** Creators' withdrawals: pay from the bank and record it, or send through Paystack where it's on. */
export default function CreatorPayoutsPage() {
  const canPay = useStaffPermission("creator:payouts:pay");
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const [status, setStatus] = useTabParam(TABS, "open", "status");
  const { data, isLoading } = useCreatorPayouts(status, canPay);
  const [openId, setOpenId] = useState<string | null>(null);
  const items = useMemo(() => data?.items ?? [], [data]);
  const open = items.find((p) => p.id === openId) ?? null;
  const paged = useClientPage(items);
  const columns = useMemo(
    () =>
      createColumns<CreatorPayout>({
        columns: [
          {
            id: "creator",
            header: "Creator",
            cell: ({ row: { original: p } }) =>
              canSeeUsers ? (
                <Link href={`/creators/${p.creatorId}`} className="text-foreground hover:underline">
                  {p.accountName}
                </Link>
              ) : (
                <span className="text-foreground">{p.accountName}</span>
              ),
          },
          {
            id: "amount",
            header: () => <span className="block text-right">Amount</span>,
            cell: ({ row: { original: p } }) => (
              <span className="block text-right font-medium tabular-nums">
                {formatMoney(p.amountMinor, p.currency)}
              </span>
            ),
          },
          {
            id: "bank",
            header: "Bank",
            cell: ({ row: { original: p } }) => (
              <span className="text-foreground text-sm">
                {p.bankName} · {p.bankCountry}
              </span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: p } }) => (
              <Badge variant={STATUS[p.status].variant}>{STATUS[p.status].label}</Badge>
            ),
          },
          {
            id: "when",
            header: status === "open" ? "Asked" : "Closed",
            cell: ({ row: { original: p } }) => (
              <span className="text-muted-foreground text-sm">
                {formatDate(status === "open" ? p.requestedAt : (p.completedAt ?? p.requestedAt))}
              </span>
            ),
          },
          {
            id: "action",
            header: "",
            enableSorting: false,
            cell: ({ row: { original: p } }) => (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant={p.status === "requested" ? "default" : "outline"}
                  onClick={() => setOpenId(p.id)}
                >
                  {p.status === "requested" ? "Pay" : "Details"}
                </Button>
              </div>
            ),
          },
        ] satisfies Column<CreatorPayout>[],
      }),
    [status, canSeeUsers],
  );

  if (!canPay) {
    return (
      <PageLayout title="Creator Payouts" subtitle="Withdrawals creators have asked for.">
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-display text-foreground text-lg">You can&apos;t see creator payouts</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            This needs the creator:payouts:pay permission. Ask a Super admin for a role that
            includes it.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Creator Payouts"
      subtitle="Withdrawals creators have asked for. Pay from the bank, then record the payment here."
    >
      <TabList
        activeTab={status}
        onTabChange={setStatus}
        tabs={[
          { value: "open", label: "Waiting" },
          { value: "closed", label: "Closed" },
        ]}
      />
      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={6} />
      ) : items.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <Banknote className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">
            {status === "open" ? "Nobody is waiting" : "No closed withdrawals"}
          </p>
        </div>
      ) : (
        <>
          <DataTable columns={columns} data={paged.rows} {...paged.table} />
          {(data?.total ?? 0) > PAGE_SIZE && (
            <p className="text-muted-foreground text-sm">
              Showing the {status === "open" ? "oldest" : "latest"} {PAGE_SIZE} of {data?.total}.
            </p>
          )}
        </>
      )}
      {open && <PayoutDialog key={open.id} payout={open} onDone={() => setOpenId(null)} />}
    </PageLayout>
  );
}

const Details = ({ payout: p }: { payout: CreatorPayout }) => {
  const rows: [string, string | null][] = [
    ["Account name", p.accountName],
    ["Account number", p.accountNumber],
    ["Bank", p.bankName],
    ["Bank country", findCountry(p.bankCountry)?.name ?? p.bankCountry],
    ["SWIFT/BIC", p.swiftCode],
    ["Details last changed", formatDate(p.accountUpdatedAt)],
    ["Reference", p.reference],
    ["Note", p.note],
  ];
  return (
    <dl className="border-border grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xs border p-3 text-sm">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-foreground font-mono break-all select-all">{v}</dd>
          </div>
        ))}
    </dl>
  );
};

const PayoutDialog = ({ payout: p, onDone }: { payout: CreatorPayout; onDone: () => void }) => {
  const queries = useQueryClient();
  const paid = useMarkCreatorPaid();
  const reject = useRejectCreatorPayout();
  const send = useSendCreatorPayout();
  const check = useCheckCreatorPayout();
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [declining, setDeclining] = useState(false);
  const busy = paid.isPending || reject.isPending || send.isPending || check.isPending;
  const amount = formatMoney(p.amountMinor, p.currency);

  // Even an error may mean the transfer was made, so always look again.
  const follow = {
    onSuccess: (r: { payout: { status: CreatorPayoutStatus; note: string | null } }) => {
      const { status, note } = r.payout;
      if (status === "paid") toast.success(`${amount} sent`);
      else if (status === "sending") toast.info(note ?? "Paystack is still working on it.");
      else toast.error(note ?? "The transfer didn't go through.");
      if (status !== "requested" && status !== "sending") onDone();
    },
    onSettled: () => void queries.invalidateQueries({ queryKey: ["creator-payouts"] }),
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {amount} to {p.accountName}
          </DialogTitle>
          <DialogDescription>
            {p.status === "requested"
              ? "Pay it from the bank and record the reference. That can't be changed afterwards."
              : p.status === "sending"
                ? "Sent through Paystack. It can't be paid another way until Paystack answers."
                : STATUS[p.status].label}
          </DialogDescription>
        </DialogHeader>
        <Details payout={p} />
        {p.refundedSinceMinor > 0 && (
          <p className="border-border bg-muted/40 rounded-xs border px-3 py-2 text-sm">
            {formatMoney(p.refundedSinceMinor, p.currency)} of this has been refunded to buyers
            since. Paying it is fine: it comes off the creator&apos;s next withdrawal. If they may
            not earn more, decline it and they can ask again for the rest.
          </p>
        )}

        {p.status === "requested" &&
          (declining ? (
            <Input
              autoFocus
              placeholder="Why? The creator sees this."
              aria-label="Reason"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          ) : (
            <Input
              placeholder="Bank reference"
              aria-label="Bank reference"
              maxLength={200}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          ))}

        <DialogFooter>
          {p.status === "sending" && (
            <Button disabled={busy} onClick={() => check.mutate({ payoutId: p.id }, follow)}>
              Check with Paystack
            </Button>
          )}
          {p.status === "requested" && declining && (
            <>
              <Button variant="ghost" onClick={() => setDeclining(false)}>
                Back
              </Button>
              <HoldToConfirmButton
                disabled={busy || reason.trim().length < 3}
                pending={reject.isPending}
                onConfirm={() =>
                  reject.mutate({ payoutId: p.id, reason: reason.trim() }, { onSuccess: onDone })
                }
              >
                Hold to decline
              </HoldToConfirmButton>
            </>
          )}
          {p.status === "requested" && !declining && (
            <>
              <Button variant="ghost" disabled={busy} onClick={() => setDeclining(true)}>
                Decline
              </Button>
              {p.canSend && (
                <Button
                  variant="outline"
                  disabled={busy || reference.trim().length > 0}
                  onClick={() => send.mutate({ payoutId: p.id }, follow)}
                >
                  {send.isPending ? "Sending…" : `Send ${amount} with Paystack`}
                </Button>
              )}
              <Button
                disabled={busy || reference.trim().length < 3}
                onClick={() =>
                  paid.mutate(
                    { payoutId: p.id, reference: reference.trim() },
                    { onSuccess: onDone },
                  )
                }
              >
                Record payment
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
