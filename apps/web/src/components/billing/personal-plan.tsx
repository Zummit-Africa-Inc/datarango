"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import {
  Button,
  ConfirmDestructive,
  Skeleton,
  individualOffers,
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
 * Your own plan: what you pay and when it renews, or, without one, the plan
 * to buy: the student plan for a verified student, Individual for everyone
 * else.
 */
export const PersonalPlan = () => {
  const t = useTranslations("settings.plan");
  const subscription = usePersonalSubscription();
  const student = useStudentStatus();
  const verified = student.data?.status === "active";

  // The offer depends on being a student, so wait to know before showing a price.
  if (subscription.isLoading || student.isLoading) return <Skeleton skeleton="list" rows={2} />;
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

  return (
    <section className="border-border space-y-4 rounded-xs border p-5">
      <h2 className="text-base">{t("title")}</h2>
      {current ? (
        <CurrentPlan subscription={current} verified={verified} />
      ) : (
        <PlanOffer verified={verified} />
      )}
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

      <ConfirmDestructive
        open={confirming}
        onOpenChange={setConfirming}
        title={t("cancelTitle")}
        description={t("cancelBody", { date: ends })}
        confirmLabel={t("cancelHold")}
        pending={cancel.isPending}
        onConfirm={() => cancel.mutate(undefined, { onSuccess: () => setConfirming(false) })}
      />

      {/* Not paid for, so not a plan yet: picking another one replaces it. */}
      {s.status === "incomplete" && (
        <div className="border-border space-y-3 border-t pt-4">
          <h3 className="text-sm font-medium">{t("chooseOther")}</h3>
          <PlanOffer verified={verified} />
        </div>
      )}
    </div>
  );
};

const PlanOffer = ({ verified }: { verified: boolean }) => {
  const t = useTranslations("settings.plan");
  const formatMoney = useFormatMoney();
  const { data, isLoading } = usePersonalPlans();
  const subscribe = useSubscribePersonal();
  const plans = data?.plans ?? [];
  const offers = verified
    ? studentOffers(plans)
    : individualOffers(plans).map((plan) => ({ plan, standardMinor: null }));
  const currencies = [...new Set(offers.map((o) => o.plan.currency))].sort();
  const [picked, setPicked] = useState<string | null>(null);
  const currency = picked ?? (currencies.includes("NGN") ? "NGN" : currencies[0]);

  if (isLoading) return <Skeleton skeleton="list" rows={2} />;
  if (offers.length === 0)
    return <p className="text-sm">{t(verified ? "notOnSale" : "individualNotOnSale")}</p>;

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground max-w-prose text-sm">
        {t(verified ? "offerBody" : "individualBody")}
      </p>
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
                {t(verified ? "buy" : "buyIndividual")}
              </Button>
            </li>
          ))}
      </ul>
    </div>
  );
};
