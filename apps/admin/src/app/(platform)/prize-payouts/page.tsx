"use client";

import { Banknote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  findCountry,
  formatMoney,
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

/**
 * Prize money owed to competition winners. Payment happens outside the
 * platform for now; record it here with its reference once it has gone.
 */
export default function PrizePayoutsPage() {
  const canPay = useStaffPermission("arena:prizes:payout");
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const [status, setStatus] = useState<PayoutStatus>("owed");
  const { data, isLoading } = usePrizePayouts(status);
  const [paying, setPaying] = useState<PrizePayoutRow | null>(null);
  const items = data?.payouts ?? [];

  if (!canPay) {
    return (
      <PageLayout title="Prize Payouts" subtitle="Prize money owed to competition winners.">
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-heading text-ink text-lg">You can&apos;t see prize payouts</p>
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
        onTabChange={(v) => setStatus(v as PayoutStatus)}
        tabs={[
          { value: "owed", label: "Owed" },
          { value: "paid", label: "Paid" },
        ]}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={6} />
      ) : items.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <Banknote className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-heading text-ink mt-3 text-lg">
            {status === "owed" ? "Nothing owed" : "No payments recorded"}
          </p>
        </div>
      ) : (
        <div className="border-hairline overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Competition</TableHead>
                <TableHead>Place</TableHead>
                <TableHead>Winner</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Bank details</TableHead>
                <TableHead>{status === "owed" ? "Final since" : "Paid"}</TableHead>
                <TableHead className="text-right">{status === "owed" ? "" : "Reference"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(({ payout: p, account }) => (
                <TableRow key={p.id}>
                  <TableCell className="text-ink">{p.competitionTitle}</TableCell>
                  <TableCell className="font-mono">{p.rank}</TableCell>
                  <TableCell>
                    {canSeeUsers ? (
                      <Link href={`/users/${p.userId}`} className="text-ink hover:underline">
                        {p.winnerName || p.userId.slice(0, 8)}
                      </Link>
                    ) : (
                      p.winnerName || p.userId.slice(0, 8)
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(p.amountMinor, p.currency)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {account ? (
                      <span className="text-ink">
                        {account.bankName} · {account.bankCountry}
                      </span>
                    ) : (
                      <Badge variant="outline">Not added yet</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    {formatDate(status === "owed" ? p.createdAt : (p.paidAt ?? p.createdAt))}
                  </TableCell>
                  <TableCell className="text-right">
                    {status === "owed" ? (
                      <Button size="sm" onClick={() => setPaying({ payout: p, account })}>
                        Record payment
                      </Button>
                    ) : (
                      <span className="font-code text-sm">{p.reference}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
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
      <p className="border-hairline bg-muted/40 rounded-xs border px-3 py-2 text-sm">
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
    <dl className="border-hairline grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xs border p-3 text-sm">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-ink font-code break-all select-all">{v}</dd>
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
