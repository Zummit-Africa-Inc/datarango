import { Check } from "lucide-react";

import { Badge } from "@datarango/ui";

import type { Invoice } from "@/hooks/billing";

export const InvoiceBadge = ({ status }: { status: Invoice["status"] }) => {
  // `noCharge` is a zero invoice, which the free tier produces every period. It
  // reads as "nothing to pay" rather than as a failure, because it isn't one.
  const label: Record<Invoice["status"], string> = {
    open: "Due",
    paid: "Paid",
    uncollectible: "Unpaid",
    void: "Void",
    noCharge: "No charge",
  };

  const variant =
    status === "paid" ? "success" : status === "uncollectible" ? "destructive" : "outline";

  return (
    <Badge variant={variant}>
      {status === "paid" && <Check className="mr-1 size-3" />}
      {label[status]}
    </Badge>
  );
};
