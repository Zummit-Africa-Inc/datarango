"use client";

import {
  BarChart3,
  Coins,
  Layers,
  NotebookPen,
  Receipt,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Button, ButtonArrow, FadeIn, Stagger, StaggerItem } from "@datarango/ui";

import { PHOTOS } from "@/content/marketing";

import { JoinBand } from "./feature-preview";
import { PageHero } from "./page-hero";
import { Eyebrow, PhotoFrame } from "./photo";

/* ---------------------------------- hero ----------------------------------- */

export const CreatorsHero = () => {
  const t = useTranslations("forCreators.hero");
  return (
    <PageHero
      accent="violet"
      actions={
        <Button asChild shape="pill" size="lg">
          <Link href="/contact">
            {t("apply")}
            <ButtonArrow />
          </Link>
        </Button>
      }
      eyebrow={t("eyebrow")}
      footnote={t("footnote")}
      lede={t("lede")}
      overlay={
        <>
          <p className="text-sm font-semibold">{t("yourCourse")}</p>
          <ul className="text-foreground-muted mt-3 space-y-2 text-sm">
            {(["status", "exercises", "price"] as const).map((row) => (
              <li className="flex justify-between" key={row}>
                <span>{t(`sample.${row}.label`)}</span>
                <span className="text-foreground font-medium">{t(`sample.${row}.value`)}</span>
              </li>
            ))}
          </ul>
        </>
      }
      photo={PHOTOS.professional}
      title={t("title")}
    />
  );
};

/* -------------------------------- features --------------------------------- */

const FEATURES = [
  { icon: Layers, key: "formats" },
  { icon: NotebookPen, key: "notebooks" },
  { icon: Coins, key: "tokens" },
  { icon: Trophy, key: "competitions" },
  { icon: BarChart3, key: "analytics" },
  { icon: Users, key: "audience" },
] as const;

export const CreatorsFeatures = () => {
  const t = useTranslations("forCreators.features");
  return (
    <section className="container mx-auto px-4 pb-20 lg:px-8 lg:pb-28">
      <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <StaggerItem className="border-border bg-card rounded-2xl border p-6" key={feature.key}>
            <span className="bg-violet-tile text-violet-tile-foreground grid size-11 place-items-center rounded-xl">
              <feature.icon className="size-5" strokeWidth={1.75} />
            </span>
            <h3 className="font-display text-foreground mt-5 text-lg font-semibold">
              {t(`${feature.key}.title`)}
            </h3>
            <p className="text-foreground-muted mt-2 text-sm leading-relaxed">
              {t(`${feature.key}.body`)}
            </p>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
};

/* ---------------------------------- steps ---------------------------------- */

const STEPS = ["apply", "onboard", "build", "paid"] as const;

export const CreatorsSteps = () => {
  const t = useTranslations("forCreators.steps");
  const format = useFormatter();
  return (
    <section className="container mx-auto px-4 pb-24 lg:px-8 lg:pb-32">
      <FadeIn className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <PhotoFrame accent="violet" photo={PHOTOS.coding} side="left" />
        <div>
          <Eyebrow accent="violet">{t("eyebrow")}</Eyebrow>
          <h2 className="font-display text-foreground mt-5 text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("title")}
          </h2>
          <ol className="mt-8 space-y-6">
            {STEPS.map((step, index) => (
              <li className="flex gap-4" key={step}>
                <span className="bg-violet-tile text-violet-tile-foreground grid size-9 shrink-0 place-items-center rounded-full font-mono text-sm font-semibold">
                  {format.number(index + 1)}
                </span>
                <div>
                  <h3 className="font-display text-foreground font-semibold">
                    {t(`${step}.title`)}
                  </h3>
                  <p className="text-foreground-muted mt-1 leading-relaxed">{t(`${step}.body`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </FadeIn>
    </section>
  );
};

/* -------------------------------- earnings --------------------------------- */

const EARNINGS = [
  { icon: Coins, key: "price" },
  { icon: Receipt, key: "share" },
  { icon: Wallet, key: "payouts" },
] as const;

export const CreatorsEarnings = () => {
  const t = useTranslations("forCreators.earnings");
  return (
    <section className="bg-violet-soft text-violet-soft-foreground">
      <div className="container mx-auto px-4 py-20 lg:px-8 lg:py-28">
        <FadeIn className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-4 text-lg opacity-85">{t("lede")}</p>
        </FadeIn>
        <Stagger className="mt-12 grid gap-4 lg:grid-cols-3">
          {EARNINGS.map((point) => (
            <StaggerItem className="bg-card text-foreground rounded-2xl p-6" key={point.key}>
              <point.icon className="size-6" strokeWidth={1.75} />
              <h3 className="font-display mt-4 text-lg font-semibold">{t(`${point.key}.title`)}</h3>
              <p className="text-foreground-muted mt-2 text-sm leading-relaxed">
                {t(`${point.key}.body`)}
              </p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
};

/* ----------------------------------- cta ----------------------------------- */

export const CreatorsCta = () => {
  const t = useTranslations("forCreators.cta");
  return (
    <div className="pt-20 lg:pt-28">
      <JoinBand
        body={t("body")}
        primary={{ href: "/contact", label: t("apply") }}
        secondary={{ href: "/pricing", label: t("pricing") }}
        title={t("title")}
      />
    </div>
  );
};
