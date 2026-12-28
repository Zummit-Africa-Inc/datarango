"use client";

import { ArrowLeft, Landmark, Printer, Receipt, Send } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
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

import {
  InvoiceStatusBadge,
  isOwed,
  MarkPaidDialog,
  SendInvoiceDialog,
} from "@/components/invoice-ui";
import { Notice, formatDate } from "@/components/people-ui";
import { formatMoney, useOrgInvoice, usePlatformOrg } from "@/hooks/operations";

const KIND: Record<string, string> = {
  base: "Subscription",
  seatProration: "Seats added mid-period",
  adjustment: "Adjustment",
};

/**
 * One of an organisation's invoices as staff see it: the charges, the dates,
 * and every time it was emailed. Sending needs billing:organization:manage.
 */
export default function OrgInvoicePage() {
  const { orgId, invoiceId } = useParams<{ orgId: string; invoiceId: string }>();
  const canView = useStaffPermission("billing:organization:view");
  const canSend = useStaffPermission("billing:organization:manage");
  const canSeeOrg = useStaffPermission("orgs:organizations:view");
  const { data: org } = usePlatformOrg(orgId, canSeeOrg);
  const { data, isLoading, error } = useOrgInvoice(orgId, invoiceId, canView);
  const [sending, setSending] = useState(false);
  const [marking, setMarking] = useState(false);

  const back = (
    <Link
      href={`/billing/${orgId}`}
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm print:hidden"
    >
      <ArrowLeft className="size-4" /> {org?.org.name ?? "Organization"} billing
    </Link>
  );

  if (!canView) {
    return (
      <PageLayout title="Invoice">
        {back}
        <Notice
          title="You can't see invoices"
          body="This needs the billing:organization:view permission."
        />
      </PageLayout>
    );
  }

  if (isLoading) {
    return (
      <PageLayout title="Invoice">
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!data) {
    return (
      <PageLayout title="Invoice">
        {back}
        <Notice title="Couldn't load this invoice" body={error?.message ?? "Try again."} />
      </PageLayout>
    );
  }

  const { invoice, lines, sends, seller } = data;
  const vatMinor = invoice.vatMinor ?? 0;

  return (
    <PageLayout
      title={`Invoice ${formatInvoiceNumber(invoice.number)}`}
      subtitle={`${org?.org.name ? `${org.org.name} · ` : ""}${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}`}
      actions={[
        <Button key="print" variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" />
          Print
        </Button>,
        ...(canSend && isOwed(invoice)
          ? [
              <Button key="paid" variant="outline" onClick={() => setMarking(true)}>
                <Landmark className="size-4" />
                Mark as paid
              </Button>,
            ]
          : []),
        ...(canSend && invoice.status !== "void"
          ? [
              <Button key="send" onClick={() => setSending(true)}>
                <Send className="size-4" />
                Send invoice
              </Button>,
            ]
          : []),
      ]}
    >
      {back}

      <section className="border-border bg-card grid gap-px overflow-hidden rounded-xs border sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Status">
          <InvoiceStatusBadge status={invoice.status} />
        </Fact>
        <Fact label="Amount">
          <span className="mono-data text-foreground text-lg font-medium">
            {formatMoney(invoice.totalMinor, invoice.currency)}
          </span>
        </Fact>
        <Fact label="Issued">{formatDate(invoice.issuedAt)}</Fact>
        <Fact label={invoice.paidAt ? "Paid" : "Due"}>
          {formatDate(invoice.paidAt ?? invoice.dueOn)}
        </Fact>
      </section>

      {seller && (
        <section className="border-border bg-card grid gap-px overflow-hidden rounded-xs border sm:grid-cols-2">
          <Fact label="From">
            <p className="text-foreground font-medium">{seller.name}</p>
            {seller.address && <p>{seller.address}</p>}
            {seller.registrationNumber && <p>Registration no. {seller.registrationNumber}</p>}
            {seller.taxId && <p>Tax ID: {seller.taxId}</p>}
          </Fact>
          <Fact label="Billed to">
            <p className="text-foreground font-medium">{org?.org.name}</p>
          </Fact>
        </section>
      )}

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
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
                <TableHead className="text-end">Qty</TableHead>
                <TableHead className="text-end">Unit price</TableHead>
                <TableHead className="text-end">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line, i) => (
                <TableRow key={i}>
                  <TableCell className="text-foreground">{line.description}</TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {KIND[line.kind] ?? line.kind}
                  </TableCell>
                  <TableCell className="mono-data text-end">{line.quantity}</TableCell>
                  <TableCell className="mono-data text-end whitespace-nowrap">
                    {formatMoney(line.unitAmountMinor, invoice.currency)}
                  </TableCell>
                  <TableCell className="mono-data text-foreground text-end whitespace-nowrap">
                    {formatMoney(line.amountMinor, invoice.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              {vatMinor > 0 && (
                <>
                  <TableRow>
                    <TableCell colSpan={4} className="text-end">
                      Subtotal
                    </TableCell>
                    <TableCell className="mono-data text-end whitespace-nowrap">
                      {formatMoney(invoice.totalMinor - vatMinor, invoice.currency)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={4} className="text-end">
                      VAT ({invoice.vatPercent}%)
                    </TableCell>
                    <TableCell className="mono-data text-end whitespace-nowrap">
                      {formatMoney(vatMinor, invoice.currency)}
                    </TableCell>
                  </TableRow>
                </>
              )}
              <TableRow>
                <TableCell colSpan={4} className="text-end font-medium">
                  Total
                </TableCell>
                <TableCell className="mono-data text-foreground text-end font-medium whitespace-nowrap">
                  {formatMoney(invoice.totalMinor, invoice.currency)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </section>

      <section className="border-border bg-card overflow-x-auto rounded-xs border print:hidden">
        <h2 className="text-foreground px-4 pt-4 text-sm font-medium">Sent</h2>
        {sends.length === 0 ? (
          <p className="text-muted-foreground px-4 pt-1 pb-4 text-sm">Never emailed by staff.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>To</TableHead>
                <TableHead className="min-w-48">Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sends.map((s) => {
                const details = parseDetails(s.details);
                return (
                  <TableRow key={s.id}>
                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                      {new Date(s.sentAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-xs">{details.recipients.join(", ")}</TableCell>
                    <TableCell className="text-sm">{details.note ?? ""}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </section>

      {marking && (
        <MarkPaidDialog orgId={orgId} invoice={invoice} onClose={() => setMarking(false)} />
      )}
      {sending && (
        <SendInvoiceDialog orgId={orgId} invoice={invoice} onClose={() => setSending(false)} />
      )}
    </PageLayout>
  );
}

const parseDetails = (json: string | null): { recipients: string[]; note: string | null } => {
  try {
    const parsed = JSON.parse(json ?? "{}") as { recipients?: string[]; note?: string | null };
    return { recipients: parsed.recipients ?? [], note: parsed.note ?? null };
  } catch {
    return { recipients: [], note: null };
  }
};

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="bg-card px-4 py-3">
    <p className="caption-upper text-muted-foreground">{label}</p>
    <div className="mt-1 text-sm">{children}</div>
  </div>
);
