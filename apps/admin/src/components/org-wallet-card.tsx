"use client";

import { Coins } from "lucide-react";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import { Button, Input, Textarea } from "@datarango/ui";

import { useCreditOrgWallet, useOrgWallet } from "@/hooks/org-wallet";

/** The org's token balance, and a credit form for staff who may add to it. */
export const OrgWalletCard = ({ orgId }: { orgId: string }) => {
  const canView = useStaffPermission("wallet:organizations:view");
  const canCredit = useStaffPermission("wallet:organizations:credit");
  const { data } = useOrgWallet(orgId, canView);
  const credit = useCreditOrgWallet(orgId);
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  if (!canView) return null;
  const value = Number(amount);
  const valid =
    Number.isInteger(value) && value > 0 && value <= 10_000_000 && memo.trim().length > 0;

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground mb-2 flex items-center gap-2 text-sm font-medium">
        <Coins className="size-4" /> Token wallet
      </h2>
      <p className="text-foreground font-display text-2xl font-semibold tabular-nums">
        {data ? data.balance.toLocaleString("en-US") : "—"}
        <span className="text-muted-foreground ms-1.5 text-sm font-normal">tokens</span>
      </p>
      <p className="text-muted-foreground mt-1 text-xs">
        Funds this organization&apos;s competition token prizes. The pool is held when a competition
        opens.
      </p>
      {canCredit && (
        <form
          className="mt-4 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            credit.mutate(
              { amount: value, memo: memo.trim() },
              {
                onSuccess: () => {
                  setAmount("");
                  setMemo("");
                },
              },
            );
          }}
        >
          <Input
            type="number"
            min={1}
            max={10_000_000}
            placeholder="Tokens to credit"
            aria-label="Tokens to credit"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Textarea
            rows={2}
            placeholder="Why (shown on the organization's statement)"
            aria-label="Reason for the credit"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={!valid || credit.isPending}>
            Credit tokens
          </Button>
        </form>
      )}
    </section>
  );
};
