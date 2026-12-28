"use client";

import { useTranslations } from "next-intl";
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
  useFormatMoney,
} from "@datarango/ui";
import { InvoiceBadge } from "@/components/invoice-badge";
import { useFormatDate } from "@/components/console-ui";
import { useMyOrgs } from "@/hooks/orgs";
import { useInvoice, usePayInvoice, type Invoice, type InvoiceLine } from "@/hooks/billing";
const KINDS: InvoiceLine["kind"][] = ["base", "seatProration", "adjustment"];

const BACK = "/billing?tab=invoices";

/**
 * One invoice: what it covers, when it was due or paid, each charge on it, and
 * a way to pay it if it's outstanding. Printing gives a clean copy.
 */
export default function InvoicePage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.invoice");
  const formatDate = useFormatDate();
  const formatMoney = useFormatMoney();
  const invoiceId = useParams<{ id: string }>().id;
  const canView = usePermission("org.billing.view");
  const canManage = usePermission("org.billing.manage");

  const { data, isLoading, error } = useInvoice(activeOrgId && canView ? invoiceId : null);
  const pay = usePayInvoice();
  const { data: orgs } = useMyOrgs();
  const org = orgs?.find((o) => o.id === activeOrgId);

  if (!activeOrgId) {
    return (
      <Shell title={t("title")}>
        <Message title={t("noOrg")}>{t("pickOrg")}</Message>
      </Shell>
    );
  }

  if (!canView) {
    return (
      <Shell title={t("title")}>
        <Message title={t("cantSee")}>
          {t.rich("needs", {
            code: () => <code className="font-mono text-xs">org.billing.view</code>,
          })}
        </Message>
      </Shell>
    );
  }

  if (isLoading) {
    return (
      <Shell title={t("title")}>
        <Skeleton skeleton="page" />
      </Shell>
    );
  }

  if (error || !data) {
    return (
      <Shell title={t("title")}>
        <Message title={t("notFound")}>
          {t.rich("notFoundBody", {
            link: (chunks) => (
              <Link href={BACK} className="text-foreground underline underline-offset-2">
                {chunks}
              </Link>
            ),
          })}
        </Message>
      </Shell>
    );
  }

  const { invoice, lines, bankTransfer, seller } = data;
  const vatMinor = invoice.vatMinor ?? 0;
  const due = invoice.status === "open" || invoice.status === "uncollectible";

  return (
    <PageLayout
      title={t("numbered", { number: formatInvoiceNumber(invoice.number) })}
      subtitle={`${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}`}
      actions={[
        <Button key="print" variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" />
          {t("print")}
        </Button>,
        ...(canManage && due
          ? [
              <Button
                key="pay"
                disabled={pay.isPending}
                onClick={() => pay.mutate({ invoiceId: invoice.id })}
              >
                {pay.isPending
                  ? t("paying")
                  : t("pay", { amount: formatMoney(invoice.totalMinor, invoice.currency) })}
              </Button>,
            ]
          : []),
      ]}
    >
      <Link
        href={BACK}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm print:hidden"
      >
        <ArrowLeft className="size-4 rtl:rotate-180" />
        {t("all")}
      </Link>
      {due && <DueNotice invoice={invoice} canManage={canManage} />}
      {due && !!bankTransfer?.length && (
        <section className="border-border bg-card rounded-xs border px-4 py-3 text-sm">
          <h2 className="text-foreground font-medium">{t("transferTitle")}</h2>
          <p className="text-muted-foreground mt-1">
            {t.rich("transferBody", {
              number: formatInvoiceNumber(invoice.number),
              strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
            })}
          </p>
          <ul className="text-foreground mt-2 space-y-0.5">
            {bankTransfer.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="border-border bg-card grid gap-px overflow-hidden rounded-xs border sm:grid-cols-2 lg:grid-cols-4">
        <Fact label={t("status")}>
          <InvoiceBadge status={invoice.status} />
        </Fact>
        <Fact label={t("amount")}>
          <span className="mono-data text-foreground text-lg font-medium">
            {formatMoney(invoice.totalMinor, invoice.currency)}
          </span>
        </Fact>
        <Fact label={t("issued")}>{formatDate(invoice.issuedAt)}</Fact>
        <Fact label={invoice.paidAt ? t("paid") : t("due")}>
          {formatDate(invoice.paidAt ?? invoice.dueOn)}
        </Fact>
      </section>

      {seller && (
        <section className="border-border bg-card grid gap-px overflow-hidden rounded-xs border sm:grid-cols-2">
          <Fact label={t("from")}>
            <p className="text-foreground font-medium">{seller.name}</p>
            {seller.address && <p>{seller.address}</p>}
            {seller.registrationNumber && (
              <p>{t("registration", { number: seller.registrationNumber })}</p>
            )}
            {seller.taxId && <p>{t("taxId", { taxId: seller.taxId })}</p>}
          </Fact>
          <Fact label={t("billedTo")}>
            <p className="text-foreground font-medium">{org?.name}</p>
          </Fact>
        </section>
      )}

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        {lines.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Receipt className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
            <p className="text-muted-foreground mt-2 text-sm">{t("noLines")}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">{t("description")}</TableHead>
                <TableHead>{t("type")}</TableHead>
                <TableHead className="text-end">{t("qty")}</TableHead>
                <TableHead className="text-end">{t("unitPrice")}</TableHead>
                <TableHead className="text-end">{t("amount")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line, i) => (
                <TableRow key={i}>
                  <TableCell className="text-foreground">{line.description}</TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {KINDS.includes(line.kind) ? t(`kind.${line.kind}`) : line.kind}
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
                      {t("subtotal")}
                    </TableCell>
                    <TableCell className="mono-data text-end whitespace-nowrap">
                      {formatMoney(invoice.totalMinor - vatMinor, invoice.currency)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={4} className="text-end">
                      {t("vat", { percent: invoice.vatPercent ?? 0 })}
                    </TableCell>
                    <TableCell className="mono-data text-end whitespace-nowrap">
                      {formatMoney(vatMinor, invoice.currency)}
                    </TableCell>
                  </TableRow>
                </>
              )}
              <TableRow>
                <TableCell colSpan={4} className="text-end font-medium">
                  {t("total")}
                </TableCell>
                <TableCell className="mono-data text-foreground text-end font-medium whitespace-nowrap">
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

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const t = useTranslations("console.invoice");
  return (
    <PageLayout title={title}>
      <Link
        href={BACK}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4 rtl:rotate-180" />
        {t("all")}
      </Link>
      {children}
    </PageLayout>
  );
};

const Message = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
    <p className="text-foreground font-medium">{title}</p>
    <p className="text-muted-foreground mt-1">{children}</p>
  </div>
);

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="bg-card px-4 py-3">
    <p className="caption-upper text-muted-foreground">{label}</p>
    <div className="mt-1 text-sm">{children}</div>
  </div>
);

const DueNotice = ({ invoice, canManage }: { invoice: Invoice; canManage: boolean }) => {
  const t = useTranslations("console.invoice");
  const formatDate = useFormatDate();
  return (
    <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm print:hidden">
      <p className="text-foreground font-medium">
        {invoice.status === "uncollectible"
          ? t("uncollectible")
          : t("dueOn", { date: formatDate(invoice.dueOn) })}
      </p>
      <p className="text-muted-foreground mt-1">{canManage ? t("payNow") : t("askOwner")}</p>
    </div>
  );
};
