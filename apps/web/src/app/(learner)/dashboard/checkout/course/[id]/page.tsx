"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, CreditCard, Lock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useUser } from "@datarango/auth";
import { Button, PageLayout, Skeleton, toast, useFormatMoney } from "@datarango/ui";

import { BillingDetailsForm, billingComplete } from "@/components/billing/billing-details-form";
import {
  EMPTY_BILLING,
  useBillingDetails,
  useBuyCourse,
  type BillingDetails,
} from "@/hooks/creators";
import { useCoursePrice } from "@/hooks/economy";
import { useCourseTree } from "@/hooks/learning";

/**
 * Buying a course with cash: what you're buying, who it's billed to, then the
 * payment provider's page. The details are saved for the next checkout and
 * copied onto the receipt. Tokens don't come through here; they unlock from
 * the course page without billing details.
 */
export default function CourseCheckoutPage() {
  const t = useTranslations("checkout");
  const formatMoney = useFormatMoney();
  const courseId = useParams<{ id: string }>().id;
  const user = useUser();
  const { data: tree, isLoading: loadingCourse } = useCourseTree(courseId);
  const { data: priceData, isLoading: loadingPrice } = useCoursePrice(courseId);
  const { data: saved, isLoading: loadingDetails } = useBillingDetails();
  const buy = useBuyCourse(courseId);

  const [details, setDetails] = useState<BillingDetails | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  // Start from what the last checkout used, else the account's name and email.
  useEffect(() => {
    if (loadingDetails || details) return;
    setDetails(
      saved?.details ?? {
        ...EMPTY_BILLING,
        fullName: user?.name ?? "",
        email: user?.email ?? "",
      },
    );
  }, [loadingDetails, saved, user, details]);

  const back = (
    <Link
      href={`/dashboard/courses/${courseId}`}
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (loadingCourse || loadingPrice || !details) {
    return (
      <PageLayout title={t("title")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  const price = priceData?.price;
  const forSale =
    price?.enabled && price.acceptsCash !== false && price.amountMinor && price.currency;

  if (!tree || !forSale) {
    return (
      <PageLayout title={t("title")}>
        {back}
        <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground font-medium">{t("notForSale")}</p>
          <p className="text-muted-foreground mt-1">{t("notForSaleBody")}</p>
        </div>
      </PageLayout>
    );
  }

  const total = formatMoney(price.amountMinor!, price.currency!);
  const ready = billingComplete(details);

  const pay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    buy.mutate(
      { courseId, forOrganization: false, billing: details },
      {
        onSuccess: (result) => {
          if (result.checkoutUrl) {
            setRedirecting(true);
            window.location.assign(result.checkoutUrl);
            return;
          }
          toast.success(t("purchased"));
          window.location.assign(`/dashboard/courses/${courseId}`);
        },
      },
    );
  };

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {back}
      <form onSubmit={pay} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="border-border bg-card space-y-4 rounded-lg border p-5">
          <div>
            <h2 className="text-foreground text-base font-semibold">{t("billingTitle")}</h2>
            <p className="text-foreground-muted text-sm">{t("billingBody")}</p>
          </div>
          <BillingDetailsForm value={details} onChange={setDetails} idPrefix="checkout" />
        </section>

        <aside className="border-border bg-card h-fit space-y-4 rounded-lg border p-5">
          <h2 className="text-foreground text-base font-semibold">{t("summary")}</h2>
          <div className="flex items-start justify-between gap-4 text-sm">
            <span className="text-foreground">{tree.course.title}</span>
            <span className="text-foreground tabular-nums">{total}</span>
          </div>
          <div className="border-border flex items-center justify-between border-t pt-4 font-semibold">
            <span>{t("total")}</span>
            <span className="tabular-nums">{total}</span>
          </div>
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!ready || buy.isPending || redirecting}
          >
            <CreditCard className="size-4" />
            {redirecting
              ? t("redirecting")
              : buy.isPending
                ? t("paying")
                : t("pay", { price: total })}
          </Button>
          {!ready && <p className="text-foreground-muted text-xs">{t("needDetails")}</p>}
          <p className="text-foreground-muted flex items-start gap-1.5 text-xs">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            {t("secure")}
          </p>
          <p className="text-foreground-muted text-xs">
            {t.rich("consent", {
              terms: (chunks) => (
                <Link className="text-foreground underline underline-offset-4" href="/terms-of-use">
                  {chunks}
                </Link>
              ),
              refunds: (chunks) => (
                <Link
                  className="text-foreground underline underline-offset-4"
                  href="/refund-policy"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </aside>
      </form>
    </PageLayout>
  );
}
