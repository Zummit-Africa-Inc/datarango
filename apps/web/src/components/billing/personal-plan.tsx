"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
  studentOffers,
  useFormatMoney,
} from "@datarango/ui";

import {
  useCancelPersonalPlan,
  usePayPersonalInvoice,
  usePersonalInvoices,
  usePersonalPlans,
  usePersonalSubscription,
  useSubscribePersonal,
  type PersonalSubscription,
} from "@/hooks/plan";
import { useStudentStatus } from "@/hooks/student";

/**
 * Your own plan: what you pay and when it renews, or, for a verified student
 * without one, the student plan to buy. Nothing is shown to anybody else: the
 * Individual plan has no purchase screen yet.
 */
export const PersonalPlan = () => {
  const t = useTranslations("settings.plan");
  const subscription = usePersonalSubscription();
  const student = useStudentStatus();
  const verified = student.data?.status === "active";

  if (subscription.isLoading) return <Skeleton skeleton="list" rows={2} />;
  const current = subscription.data?.subscription;

  // A failed read must not look like "no plan" and offer a second one.
  if (subscription.isError || !subscription.data) {
    return (
      <section
        className="border-border flex flex-wrap items-center gap-3 rounded-xs border p-5 text-sm"
        role="alert"
      >
        <p>{t("loadFailed")}</p>
        <Button variant="outline" size="sm" onClick={() => void subscription.refetch()}>
          {t("retry")}
        </Button>
      </section>
    );
  }

  if (!current && !verified) return null;

  return (
    <section className="border-border space-y-4 rounded-xs border p-5">
      <h2 className="text-base">{t("title")}</h2>
      {current ? <CurrentPlan subscription={current} verified={verified} /> : <StudentOffer />}
    </section>
  );
};

const CurrentPlan = ({
  subscription: s,
  verified,
}: {
  subscription: PersonalSubscription;
  verified: boolean;
}) => {
  const t = useTranslations("settings.plan");
  const tCommon = useTranslations("settings");
  const formatMoney = useFormatMoney();
  const format = useFormatter();
  const cancel = useCancelPersonalPlan();
  const pay = usePayPersonalInvoice();
  const [confirming, setConfirming] = useState(false);

  const owes = s.status === "incomplete" || s.status === "pastDue" || s.status === "suspended";
  const { data: invoices } = usePersonalInvoices(owes);
  const unpaid = invoices?.invoices.find(
    (i) => i.status === "open" || i.status === "uncollectible",
  );
  const ends = format.dateTime(new Date(s.currentPeriodEnd), {
    dateStyle: "long",
    timeZone: "UTC",
  });
  const canCancel = !s.cancelAtPeriodEnd && (s.status === "active" || s.status === "pastDue");

  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="font-medium">{t(s.tier === "student" ? "student" : "individual")}</p>
        <p className="text-muted-foreground">
          {t(s.interval, { price: formatMoney(s.unitAmountMinor, s.currency) })}
        </p>
      </div>

      {s.status === "incomplete" ? (
        <p role="status">{t("incomplete")}</p>
      ) : owes ? (
        <p role="status">{t(s.status === "pastDue" ? "pastDue" : "suspended")}</p>
      ) : (
        <p>{t(s.cancelAtPeriodEnd ? "endsOn" : "renewsOn", { date: ends })}</p>
      )}

      {verified && s.tier === "individual" && !owes && (
        <p className="text-muted-foreground max-w-prose">{t("switch")}</p>
      )}

      <div className="flex flex-wrap gap-2">
        {unpaid && (
          <Button
            size="sm"
            disabled={pay.isPending}
            onClick={() => pay.mutate({ invoiceId: unpaid.id })}
          >
            {t("pay", { price: formatMoney(unpaid.totalMinor, unpaid.currency) })}
          </Button>
        )}
        {canCancel && (
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            {t("cancel")}
          </Button>
        )}
      </div>

      {confirming && (
        <Dialog open onOpenChange={(open) => !open && setConfirming(false)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("cancelTitle")}</DialogTitle>
              <DialogDescription>{t("cancelBody", { date: ends })}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                {tCommon("cancel")}
              </Button>
              <Button
                variant="destructive"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate(undefined, { onSuccess: () => setConfirming(false) })}
              >
                {t("cancel")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

const StudentOffer = () => {
  const t = useTranslations("settings.plan");
  const formatMoney = useFormatMoney();
  const { data, isLoading } = usePersonalPlans();
  const subscribe = useSubscribePersonal();
  const offers = studentOffers(data?.plans ?? []);
  const currencies = [...new Set(offers.map((o) => o.plan.currency))].sort();
  const [picked, setPicked] = useState<string | null>(null);
  const currency = picked ?? (currencies.includes("NGN") ? "NGN" : currencies[0]);

  if (isLoading) return <Skeleton skeleton="list" rows={2} />;
  if (offers.length === 0) return <p className="text-sm">{t("notOnSale")}</p>;

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground max-w-prose text-sm">{t("offerBody")}</p>
      {currencies.length > 1 && (
        <div className="flex gap-2" role="group" aria-label={t("currency")}>
          {currencies.map((c) => (
            <Button
              key={c}
              size="sm"
              variant={c === currency ? "default" : "outline"}
              aria-pressed={c === currency}
              onClick={() => setPicked(c)}
            >
              {c}
            </Button>
          ))}
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {offers
          .filter((o) => o.plan.currency === currency)
          .map(({ plan, standardMinor }) => (
            <li key={plan.code} className="border-border space-y-3 rounded-xs border p-4 text-sm">
              <div>
                <p className="text-base font-medium">
                  {t(plan.interval, { price: formatMoney(plan.unitAmountMinor, plan.currency) })}
                </p>
                {standardMinor != null && (
                  <p className="text-muted-foreground">
                    {t("insteadOf", { price: formatMoney(standardMinor, plan.currency) })}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                disabled={subscribe.isPending}
                onClick={() => subscribe.mutate({ planCode: plan.code, seats: 0 })}
              >
                {t("buy")}
              </Button>
            </li>
          ))}
      </ul>
    </div>
  );
};
