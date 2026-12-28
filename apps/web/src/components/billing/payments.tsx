"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Receipt } from "lucide-react";
import Link from "next/link";

import { Badge, Button, PagedList, Skeleton, useFormatMoney } from "@datarango/ui";

import { useCourseTree } from "@/hooks/learning";
import { usePayments, type Payment, type PaymentStatus as Status } from "@/hooks/payments";

/** Everything the person paid for, or tried to, with a receipt for what went through. */
export const Payments = () => {
  const t = useTranslations("settings.billing");
  const { payments, isLoading, isError, retry } = usePayments();

  return (
    <section className="border-border rounded-xs border p-5">
      <h2 className="text-base">{t("purchasesTitle")}</h2>
      {isLoading ? (
        <Skeleton skeleton="table" rows={3} columns={4} />
      ) : (
        <>
          {isError && (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm" role="alert">
              <p>{t("loadFailed")}</p>
              <Button variant="outline" size="sm" onClick={retry}>
                {t("retry")}
              </Button>
            </div>
          )}
          {payments.length > 0 ? (
            <PagedList items={payments} itemKey={(p) => p.id} className="mt-3">
              {(p) => <PaymentRow payment={p} />}
            </PagedList>
          ) : (
            !isError && <p className="text-muted-foreground mt-1 text-sm">{t("noPurchases")}</p>
          )}
        </>
      )}
    </section>
  );
};

export const PaymentStatus = ({ status }: { status: Status }) => {
  const t = useTranslations("settings.billing.status");
  const variant = status === "paid" ? "success" : status === "declined" ? "destructive" : "outline";
  return <Badge variant={variant}>{t(status)}</Badge>;
};

/** What was bought, in words. */
export const PaymentTitle = ({ payment }: { payment: Payment }) => {
  const t = useTranslations("settings.billing");
  const format = useFormatter();
  if (payment.kind === "course") return <CourseTitle courseId={payment.courseId} />;
  if (payment.kind === "tokens") return <>{t("tokens", { count: payment.tokens })}</>;
  const day = (date: string) =>
    format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  return <>{t("plan", { from: day(payment.periodStart), to: day(payment.periodEnd) })}</>;
};

const CourseTitle = ({ courseId }: { courseId: string }) => {
  const t = useTranslations("settings.billing");
  const { data: tree } = useCourseTree(courseId);
  return <>{tree?.course.title ?? t("aCourse")}</>;
};

const PaymentRow = ({ payment }: { payment: Payment }) => {
  const t = useTranslations("settings.billing");
  const formatMoney = useFormatMoney();

  return (
    <div className="flex flex-wrap items-center gap-3 py-0.5">
      <div className="min-w-0 flex-1">
        <p className="text-foreground truncate font-medium">
          <PaymentTitle payment={payment} />
        </p>
        <p className="text-muted-foreground text-xs">{new Date(payment.at).toLocaleDateString()}</p>
      </div>
      <span className="tabular-nums">{formatMoney(payment.amountMinor, payment.currency)}</span>
      <PaymentStatus status={payment.status} />
      {(payment.status === "paid" || payment.status === "refunded") && (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/dashboard/receipts/${payment.id}`}>
            <Receipt className="size-4" />
            {t("receipt")}
          </Link>
        </Button>
      )}
    </div>
  );
};
