"use client";

import { ArrowLeft, Printer, Receipt } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Button,
  formatInvoiceNumber,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { InvoiceBadge } from "@/components/invoice-badge";
import {
  formatDate,
  formatMoney,
  useInvoice,
  usePayInvoice,
  type Invoice,
  type InvoiceLine,
} from "@/hooks/billing";

const KIND_LABEL: Record<InvoiceLine["kind"], string> = {
  base: "Plan",
  seatProration: "Seat change",
  adjustment: "Adjustment",
};

const BACK = "/billing?tab=invoices";

/**
 * One invoice: what it covers, when it was due or paid, each charge on it, and
 * a way to pay it if it's outstanding. Printing gives a clean copy.
 */
export default function InvoicePage() {
  const { activeOrgId } = useActiveOrg();
  const invoiceId = useParams<{ id: string }>().id;
  const canView = usePermission("org.billing.view");
  const canManage = usePermission("org.billing.manage");

  const { data, isLoading, error } = useInvoice(activeOrgId && canView ? invoiceId : null);
  const pay = usePayInvoice();

  if (!activeOrgId) {
    return (
      <Shell title="Invoice">
        <Message title="No organization selected">
          Pick an organization to see its invoices.
        </Message>
      </Shell>
    );
  }

  if (!canView) {
    return (
      <Shell title="Invoice">
        <Message title="You can't see billing here">
          Viewing billing needs the <code className="font-code text-xs">org.billing.view</code>{" "}
          permission. Ask an owner or admin.
        </Message>
      </Shell>
    );
  }

  if (isLoading) {
    return (
      <Shell title="Invoice">
        <Skeleton skeleton="page" />
      </Shell>
    );
  }

  if (error || !data) {
    return (
      <Shell title="Invoice">
        <Message title="Invoice not found">
          This invoice doesn&apos;t exist or belongs to another organization.{" "}
          <Link href={BACK} className="text-ink underline underline-offset-2">
            Back to invoices
          </Link>
        </Message>
      </Shell>
    );
  }

  const { invoice, lines } = data;
  const due = invoice.status === "open" || invoice.status === "uncollectible";

  return (
    <PageLayout
      title={`Invoice ${formatInvoiceNumber(invoice.number)}`}
      subtitle={`${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}`}
      actions={[
        <Button key="print" variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" />
          Print
        </Button>,
        ...(canManage && due
          ? [
              <Button
                key="pay"
                disabled={pay.isPending}
                onClick={() => pay.mutate({ invoiceId: invoice.id })}
              >
                {pay.isPending
                  ? "Paying…"
                  : `Pay ${formatMoney(invoice.totalMinor, invoice.currency)}`}
              </Button>,
            ]
          : []),
      ]}
    >
      <Link
        href={BACK}
        className="text-muted-foreground hover:text-ink inline-flex items-center gap-1.5 text-sm print:hidden"
      >
        <ArrowLeft className="size-4" />
        All invoices
      </Link>

      {due && <DueNotice invoice={invoice} canManage={canManage} />}

      <section className="border-hairline bg-card grid gap-px overflow-hidden rounded-xs border sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Status">
          <InvoiceBadge status={invoice.status} />
        </Fact>
        <Fact label="Amount">
          <span className="mono-data text-ink text-lg font-medium">
            {formatMoney(invoice.totalMinor, invoice.currency)}
          </span>
        </Fact>
        <Fact label="Issued">{formatDate(invoice.issuedAt)}</Fact>
        <Fact label={invoice.paidAt ? "Paid" : "Due"}>
          {formatDate(invoice.paidAt ?? invoice.dueOn)}
        </Fact>
      </section>

      <section className="border-hairline bg-card overflow-x-auto rounded-xs border">
        {lines.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Receipt className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
            <p className="text-muted-foreground mt-2 text-sm">No charges on this invoice.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">Description</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit price</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line, i) => (
                <TableRow key={i}>
                  <TableCell className="text-ink">{line.description}</TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {KIND_LABEL[line.kind] ?? line.kind}
                  </TableCell>
                  <TableCell className="mono-data text-right">{line.quantity}</TableCell>
                  <TableCell className="mono-data text-right whitespace-nowrap">
                    {formatMoney(line.unitAmountMinor, invoice.currency)}
                  </TableCell>
                  <TableCell className="mono-data text-ink text-right whitespace-nowrap">
                    {formatMoney(line.amountMinor, invoice.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={4} className="text-right font-medium">
                  Total
                </TableCell>
                <TableCell className="mono-data text-ink text-right font-medium whitespace-nowrap">
                  {formatMoney(invoice.totalMinor, invoice.currency)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </section>
    </PageLayout>
  );
}

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <PageLayout title={title}>
    <Link
      href={BACK}
      className="text-muted-foreground hover:text-ink inline-flex items-center gap-1.5 text-sm"
    >
      <ArrowLeft className="size-4" />
      All invoices
    </Link>
    {children}
  </PageLayout>
);

const Message = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
    <p className="text-ink font-medium">{title}</p>
    <p className="text-muted-foreground mt-1">{children}</p>
  </div>
);

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="bg-card px-4 py-3">
    <p className="caption-upper text-muted-foreground">{label}</p>
    <div className="mt-1 text-sm">{children}</div>
  </div>
);

const DueNotice = ({ invoice, canManage }: { invoice: Invoice; canManage: boolean }) => (
  <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm print:hidden">
    <p className="text-ink font-medium">
      {invoice.status === "uncollectible"
        ? "This invoice couldn't be collected"
        : `Due ${formatDate(invoice.dueOn)}`}
    </p>
    <p className="text-muted-foreground mt-1">
      {canManage
        ? "Use Pay to settle it now."
        : "An owner or admin with org.billing.manage can pay it."}
    </p>
  </div>
);
