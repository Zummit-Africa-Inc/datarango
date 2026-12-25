"use client";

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
  Input,
  PageLayout,
  Skeleton,
  TabList,
  createColumns,
  findCountry,
  formatMoney,
  useClientPage,
  type Column,
  useTabParam,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { formatDate } from "@/components/people-ui";
import {
  useMarkPayoutPaid,
  usePrizePayouts,
  type PayoutAccount,
  type PrizePayout,
  type PayoutStatus,
  type PrizePayoutRow,
} from "@/hooks/arena";

const PAYOUT_TABS = ["owed", "paid"] as const satisfies readonly PayoutStatus[];

/**
 * Prize money owed to competition winners. Payment happens outside the
 * platform for now; record it here with its reference once it has gone.
 */
export default function PrizePayoutsPage() {
  const canPay = useStaffPermission("arena:prizes:payout");
  const canSeeUsers = useStaffPermission("users:accounts:view");
  // The open tab lives in the URL (?status=), so a link or a reload lands on it.
  const [status, setStatus] = useTabParam(PAYOUT_TABS, "owed", "status");
  const { data, isLoading } = usePrizePayouts(status);
  const [paying, setPaying] = useState<PrizePayoutRow | null>(null);
  const items = useMemo(() => data?.payouts ?? [], [data]);
  const paged = useClientPage(items);
  const columns = useMemo(
    () =>
      createColumns<PrizePayoutRow>({
        columns: [
          {
            id: "competition",
            header: "Competition",
            cell: ({ row: { original: r } }) => (
              <span className="text-foreground">{r.payout.competitionTitle}</span>
            ),
          },
          {
            id: "place",
            header: "Place",
            cell: ({ row: { original: r } }) => <span className="font-mono">{r.payout.rank}</span>,
          },
          {
            id: "winner",
            header: "Winner",
            cell: ({
              row: {
                original: { payout: p },
              },
            }) => {
              const name = p.winnerName || p.userId.slice(0, 8);
              return canSeeUsers ? (
                <Link href={`/users/${p.userId}`} className="text-foreground hover:underline">
                  {name}
                </Link>
              ) : (
                name
              );
            },
          },
          {
            id: "amount",
            header: () => <span className="block text-right">Amount</span>,
            cell: ({
              row: {
                original: { payout: p },
              },
            }) => (
              <span className="block text-right font-medium tabular-nums">
                {formatMoney(p.amountMinor, p.currency)}
              </span>
            ),
          },
          {
            id: "bank",
            header: "Bank details",
            cell: ({
              row: {
                original: { account },
              },
            }) =>
              account ? (
                <span className="text-foreground text-sm">
                  {account.bankName} · {account.bankCountry}
                </span>
              ) : (
                <Badge variant="outline">Not added yet</Badge>
              ),
          },
          {
            id: "when",
            header: status === "owed" ? "Final since" : "Paid",
            cell: ({
              row: {
                original: { payout: p },
              },
            }) => (
              <span className="text-muted-foreground text-sm">
                {formatDate(status === "owed" ? p.createdAt : (p.paidAt ?? p.createdAt))}
              </span>
            ),
          },
          {
            id: "reference",
            header: () => (
              <span className="block text-right">{status === "owed" ? "" : "Reference"}</span>
            ),
            enableSorting: false,
            cell: ({ row: { original: r } }) => (
              <div className="flex justify-end">
                {status === "owed" ? (
                  <Button size="sm" onClick={() => setPaying(r)}>
                    Record payment
                  </Button>
                ) : (
                  <span className="font-mono text-sm">{r.payout.reference}</span>
                )}
              </div>
            ),
          },
        ] satisfies Column<PrizePayoutRow>[],
      }),
    [status, canSeeUsers],
  );

  if (!canPay) {
    return (
      <PageLayout title="Prize Payouts" subtitle="Prize money owed to competition winners.">
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-display text-foreground text-lg">You can&apos;t see prize payouts</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            This needs the arena:prizes:payout permission. Ask a Super admin for a role that
            includes it.
          </p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Prize Payouts"
      subtitle="Prize money owed to winners once results are final. Pay it, then record the payment here."
      actions={[
        <ExportButton
          key="export"
          path="/staff/arena/prize-payouts"
          params={{ status }}
          name={`prize-payouts-${status}`}
          disabled={!data?.payouts?.length}
        />,
      ]}
    >
      <TabList
        activeTab={status}
        onTabChange={setStatus}
        tabs={[
          { value: "owed", label: "Owed" },
          { value: "paid", label: "Paid" },
        ]}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={6} />
      ) : items.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <Banknote className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">
            {status === "owed" ? "Nothing owed" : "No payments recorded"}
          </p>
        </div>
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
      )}

      {paying && (
        <PaidDialog
          payout={paying.payout}
          account={paying.account}
          onDone={() => setPaying(null)}
        />
      )}
    </PageLayout>
  );
}

/** The winner's bank details, laid out the way a transfer form asks for them. */
const AccountDetails = ({ account }: { account: PayoutAccount | null }) => {
  if (!account) {
    return (
      <p className="border-border bg-muted/40 rounded-xs border px-3 py-2 text-sm">
        The winner hasn&apos;t added bank details yet. They add them in Settings › Billing on the
        web app.
      </p>
    );
  }
  const rows: [string, string | null][] = [
    ["Account name", account.accountName],
    ["Account number", account.accountNumber],
    ["Bank", account.bankName],
    ["Bank country", findCountry(account.bankCountry)?.name ?? account.bankCountry],
    ["SWIFT/BIC", account.swiftCode],
    ["IBAN", account.iban],
    ["Routing / sort code", account.routingNumber],
    ["Bank address", account.bankAddress],
    ["Account currency", account.currency],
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

const PaidDialog = ({
  payout,
  account,
  onDone,
}: {
  payout: PrizePayout;
  account: PayoutAccount | null;
  onDone: () => void;
}) => {
  const mark = useMarkPayoutPaid();
  const [reference, setReference] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Record {formatMoney(payout.amountMinor, payout.currency)} paid to{" "}
            {payout.winnerName || "the winner"}?
          </DialogTitle>
          <DialogDescription>
            Place {payout.rank} in {payout.competitionTitle}. Give the transfer reference; it
            can&apos;t be changed afterwards.
          </DialogDescription>
        </DialogHeader>
        <AccountDetails account={account} />
        <Input
          autoFocus
          placeholder="Payment reference"
          aria-label="Payment reference"
          maxLength={200}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button
            disabled={mark.isPending || reference.trim().length === 0}
            onClick={() =>
              mark.mutate(
                { payoutId: payout.id, reference: reference.trim() },
                { onSuccess: onDone },
              )
            }
          >
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
