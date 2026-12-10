import { useTranslations } from "next-intl";
import { Check } from "lucide-react";

import { Badge } from "@datarango/ui";

import type { Invoice } from "@/hooks/billing";

export const InvoiceBadge = ({ status }: { status: Invoice["status"] }) => {
  // `noCharge` is a zero invoice, which the free tier produces every period. It
  // reads as "nothing to pay" rather than as a failure, because it isn't one.
  const t = useTranslations("console.invoiceStatus");

  const variant =
    status === "paid" ? "success" : status === "uncollectible" ? "destructive" : "outline";

  return (
    <Badge variant={variant}>
      {status === "paid" && <Check className="me-1 size-3" />}
      {t(status)}
    </Badge>
  );
};
