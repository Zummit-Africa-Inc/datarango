"use client";

import { useMessages, useTranslations } from "next-intl";
import { Building2, Check, GraduationCap, User } from "lucide-react";
import Link from "next/link";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  FadeIn,
  Stagger,
  StaggerItem,
  cn,
} from "@datarango/ui";

/* ---------------------------------- plans ---------------------------------- */

/** A message map like `{ f1: "…", f2: "…" }`, in order. */

const PLANS = [
  { key: "individuals", icon: User, href: "/signup", highlight: false },
  { key: "teams", icon: Building2, href: "/signup?intent=org", highlight: true },
  { key: "enterprise", icon: GraduationCap, href: "/contact", highlight: false },
] as const;

export const PricingPlans = () => {
  const t = useTranslations("pricing");
  const { plans } = useMessages().pricing;
  return (
    <section className="container mx-auto px-4 pb-24 lg:px-8">
      <Stagger className="grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <StaggerItem
            className={cn(
              "flex flex-col rounded-3xl border p-8",
              plan.highlight
                ? "bg-band text-on-band border-transparent shadow-(--shadow-high)"
                : "border-border bg-card",
            )}
            key={plan.key}
          >
            <plan.icon
              className={cn("size-8", plan.highlight ? "text-on-band" : "text-primary")}
              strokeWidth={1.5}
            />
            <h2
              className={cn(
                "font-display mt-5 text-xl font-semibold",
                plan.highlight && "text-on-band",
              )}
            >
              {t(`plans.${plan.key}.name`)}
            </h2>
            <p className="mt-4">
              <span className="font-mono text-3xl">{t(`plans.${plan.key}.price`)}</span>{" "}
              <span
                className={cn(
                  "text-sm",
                  plan.highlight ? "text-on-band-muted" : "text-foreground-muted",
                )}
              >
                {t(`plans.${plan.key}.period`)}
              </span>
            </p>
            <p
              className={cn(
                "mt-4 text-sm leading-relaxed",
                plan.highlight ? "text-on-band-muted" : "text-foreground-muted",
              )}
            >
              {t(`plans.${plan.key}.description`)}
            </p>
            <ul className="mt-6 flex-1 space-y-3">
              {Object.values(plans[plan.key].features).map((feature) => (
                <li className="flex items-start gap-x-2.5 text-sm" key={feature}>
                  <Check
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      plan.highlight ? "text-on-band" : "text-primary",
                    )}
                  />
                  <span className={plan.highlight ? "text-on-band" : undefined}>{feature}</span>
                </li>
              ))}
            </ul>
            <Button
              asChild
              className={cn("mt-8 h-11 w-full rounded-full", false)}
              variant={plan.highlight ? "default-inverse" : "secondary"}
            >
              <Link href={plan.href}>{t(`plans.${plan.key}.cta`)}</Link>
            </Button>
          </StaggerItem>
        ))}
      </Stagger>
      <FadeIn className="text-foreground-muted mx-auto mt-10 max-w-2xl text-center text-sm">
        {t("footnote")}
      </FadeIn>
    </section>
  );
};

/* ----------------------------------- FAQ ------------------------------------ */

export const PricingFaq = () => {
  const t = useTranslations("pricing");
  const faqs = Object.values(useMessages().pricing.faq);
  return (
    <section className="border-border border-t">
      <div className="container mx-auto grid gap-12 px-4 py-24 lg:grid-cols-3 lg:px-8">
        <FadeIn>
          <h2 className="font-display text-3xl font-semibold tracking-tight lg:text-4xl">
            {t("faqTitle")}
          </h2>
          <p className="text-foreground-muted mt-4">
            {t("faqLede")}{" "}
            <Link className="text-primary underline-offset-4 hover:underline" href="/contact">
              {t("talkToUs")}
            </Link>
          </p>
        </FadeIn>
        <FadeIn className="lg:col-span-2" delay={0.1}>
          <Accordion collapsible type="single">
            {faqs.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger className="text-start text-base font-medium">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-foreground-muted leading-relaxed">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </FadeIn>
      </div>
    </section>
  );
};
