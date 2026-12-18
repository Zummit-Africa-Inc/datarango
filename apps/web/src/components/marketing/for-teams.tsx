"use client";

import {
  BarChart3,
  BookOpen,
  Building2,
  Coins,
  KeyRound,
  Receipt,
  ShieldCheck,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Button, ButtonArrow, FadeIn, Stagger, StaggerItem } from "@datarango/ui";

import { PHOTOS } from "@/content/marketing";

import { JoinBand } from "./feature-preview";
import { PageHero } from "./page-hero";
import { Eyebrow, PhotoFrame } from "./photo";

/* ---------------------------------- hero ----------------------------------- */

const SAMPLE_PROGRESS = [
  { key: "analysis", value: 82 },
  { key: "ml", value: 64 },
  { key: "sql", value: 91 },
] as const;

export const TeamsHero = () => {
  const t = useTranslations("forTeams.hero");
  const format = useFormatter();
  return (
    <PageHero
      accent="teal"
      actions={
        <>
          <Button asChild shape="pill" size="lg">
            <Link href="/signup?intent=org">
              {t("createOrg")}
              <ButtonArrow />
            </Link>
          </Button>
          <Button asChild shape="pill" size="lg" variant="secondary">
            <Link href="/contact">{t("demo")}</Link>
          </Button>
        </>
      }
      eyebrow={t("eyebrow")}
      footnote={t("footnote")}
      lede={t("lede")}
      overlay={
        <>
          <p className="text-sm font-semibold">{t("thisCycle")}</p>
          <ul className="mt-3 space-y-3">
            {SAMPLE_PROGRESS.map((course) => (
              <li key={course.key}>
                <div className="text-foreground-muted flex justify-between text-xs">
                  <span>{t(`sample.${course.key}`)}</span>
                  <span className="font-mono">
                    {format.number(course.value / 100, { style: "percent" })}
                  </span>
                </div>
                <div className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${course.value}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      }
      photo={PHOTOS.training}
      title={t("title")}
    />
  );
};

/* -------------------------------- features --------------------------------- */

const FEATURES = [
  { icon: UserPlus, key: "invites" },
  { icon: KeyRound, key: "roles" },
  { icon: BookOpen, key: "assignments" },
  { icon: BarChart3, key: "progress" },
  { icon: Trophy, key: "competitions" },
  { icon: ShieldCheck, key: "sso" },
] as const;

export const TeamsFeatures = () => {
  const t = useTranslations("forTeams.features");
  return (
    <section className="container mx-auto px-4 pb-20 lg:px-8 lg:pb-28">
      <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <StaggerItem className="border-border bg-card rounded-2xl border p-6" key={feature.key}>
            <span className="bg-teal-tile text-teal-tile-foreground grid size-11 place-items-center rounded-xl">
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

const STEPS = [
  { icon: Building2, key: "create" },
  { icon: Users, key: "invite" },
  { icon: BookOpen, key: "assign" },
  { icon: BarChart3, key: "track" },
] as const;

export const TeamsSteps = () => {
  const t = useTranslations("forTeams.steps");
  const format = useFormatter();
  return (
    <section className="container mx-auto px-4 pb-24 lg:px-8 lg:pb-32">
      <FadeIn className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <PhotoFrame accent="teal" photo={PHOTOS.colleagues} side="left" />
        <div>
          <Eyebrow accent="teal">{t("eyebrow")}</Eyebrow>
          <h2 className="font-display text-foreground mt-5 text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("title")}
          </h2>
          <ol className="mt-8 space-y-6">
            {STEPS.map((step, index) => (
              <li className="flex gap-4" key={step.key}>
                <span className="bg-teal-tile text-teal-tile-foreground grid size-9 shrink-0 place-items-center rounded-full font-mono text-sm font-semibold">
                  {format.number(index + 1)}
                </span>
                <div>
                  <h3 className="font-display text-foreground font-semibold">
                    {t(`${step.key}.title`)}
                  </h3>
                  <p className="text-foreground-muted mt-1 leading-relaxed">
                    {t(`${step.key}.body`)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </FadeIn>
    </section>
  );
};

/* --------------------------------- billing --------------------------------- */

const BILLING = [
  { icon: Coins, key: "rate" },
  { icon: Users, key: "seats" },
  { icon: Receipt, key: "predictable" },
] as const;

export const TeamsBilling = () => {
  const t = useTranslations("forTeams.billing");
  return (
    <section className="bg-teal-soft text-teal-soft-foreground">
      <div className="container mx-auto px-4 py-20 lg:px-8 lg:py-28">
        <FadeIn className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("title")}
          </h2>
        </FadeIn>
        <Stagger className="mt-12 grid gap-4 lg:grid-cols-3">
          {BILLING.map((point) => (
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

export const TeamsCta = () => {
  const t = useTranslations("forTeams.cta");
  return (
    <div className="pt-20 lg:pt-28">
      <JoinBand
        body={t("body")}
        primary={{ href: "/signup?intent=org", label: t("createOrg") }}
        secondary={{ href: "/contact", label: t("demo") }}
        title={t("title")}
      />
    </div>
  );
};
