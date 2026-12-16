"use client";

import { Banknote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  ToggleGroup,
  ToggleGroupItem,
  formatMoney,
} from "@datarango/ui";

import { formatDate } from "@/components/people-ui";
import {
  useMarkPayoutPaid,
  usePrizePayouts,
  type PayoutStatus,
  type PrizePayout,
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
  const [paying, setPaying] = useState<PrizePayout | null>(null);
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
    >
      <ToggleGroup
        type="single"
        variant="outline"
        value={status}
        onValueChange={(v) => v && setStatus(v as PayoutStatus)}
      >
        <ToggleGroupItem value="owed">Owed</ToggleGroupItem>
        <ToggleGroupItem value="paid">Paid</ToggleGroupItem>
      </ToggleGroup>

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
                <TableHead>{status === "owed" ? "Final since" : "Paid"}</TableHead>
                <TableHead className="text-right">{status === "owed" ? "" : "Reference"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((p) => (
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
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    {formatDate(status === "owed" ? p.createdAt : (p.paidAt ?? p.createdAt))}
                  </TableCell>
                  <TableCell className="text-right">
                    {status === "owed" ? (
                      <Button size="sm" onClick={() => setPaying(p)}>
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

      {paying && <PaidDialog payout={paying} onDone={() => setPaying(null)} />}
    </PageLayout>
  );
}

const PaidDialog = ({ payout, onDone }: { payout: PrizePayout; onDone: () => void }) => {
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
