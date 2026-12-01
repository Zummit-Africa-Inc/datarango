"use client";

import { useParams } from "next/navigation";

import { formatInvoiceNumber, PageLayout, Skeleton } from "@datarango/ui";
import { useActiveOrg, usePermission } from "@datarango/auth";
import { useInvoice } from "@/hooks/billing";

export default function InvoicePage() {
  const { activeOrgId } = useActiveOrg();
  const invoiceId = useParams().id as string;
  const canView = usePermission("org.billing.view");

  const { data: invoiceData, isLoading } = useInvoice(invoiceId);
  const invoice = invoiceData?.invoice;

  if (!activeOrgId) {
    return (
      <PageLayout title="Invoice" subtitle="">
        <p className="text-muted-foreground border-hairline bg-card rounded-xs border px-4 py-8 text-center text-sm">
          No organization selected.
        </p>
      </PageLayout>
    );
  }

  if (!invoice) {
    return (
      <PageLayout title="Invoice" subtitle="">
        <NoInvoice />
      </PageLayout>
    );
  }

  if (!canView) {
    return (
      <PageLayout title="Invoice" subtitle="">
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
    <PageLayout title={formatInvoiceNumber(invoice.number)} subtitle="">
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3">
          <div className=""></div>
          <div className=""></div>
        </div>
      )}
    </PageLayout>
  );
}

const NoInvoice = () => {
  return (
    <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
      <p className="text-ink font-medium">Invoice Not Found</p>
      <p className="text-muted-foreground mt-1"></p>
    </div>
  );
};
