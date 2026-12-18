"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  Award,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Check,
  Coins,
  Flame,
  NotebookPen,
  Play,
  Quote,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  ACCENT_CLASSES,
  Button,
  ButtonArrow,
  Circle,
  FadeIn,
  HalfMoon,
  Ring,
  Stagger,
  StaggerItem,
  cn,
  type AccentToken,
} from "@datarango/ui";

import { INSTRUCTORS, PHOTOS, TESTIMONIALS, type Photo } from "@/content/marketing";

const SectionHeading = ({ title, lede }: { title: string; lede?: string }) => (
  <div className="mx-auto max-w-2xl text-center">
    <h2 className="font-display text-foreground text-3xl font-semibold tracking-tight lg:text-5xl">
      {title}
    </h2>
    {lede && <p className="text-foreground-muted mt-4 text-lg">{lede}</p>}
  </div>
);

/** Python shown in the notebook card: code, so never translated. */
const SAMPLE_CODE = ["model.fit(X_train, y_train)", "roc_auc_score(y_test, preds)"] as const;

/* ------------------------------ proof strip ------------------------------- */

const PROOF: { icon: LucideIcon; key: "notebooks" | "graded" | "competitions" | "tokens" }[] = [
  { icon: NotebookPen, key: "notebooks" },
  { icon: BadgeCheck, key: "graded" },
  { icon: Trophy, key: "competitions" },
  { icon: Coins, key: "tokens" },
];

/** One line of what makes Datarango different, straight under the hero. */
export const ProofStrip = () => {
  const t = useTranslations("home.proof");
  return (
    <section className="border-border border-y">
      <ul className="container mx-auto grid grid-cols-1 gap-x-8 gap-y-4 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
        {PROOF.map((item) => (
          <li
            className="text-foreground flex items-center gap-3 text-sm font-medium"
            key={item.key}
          >
            <span className="bg-primary-soft text-primary-soft-foreground grid size-9 shrink-0 place-items-center rounded-full">
              <item.icon className="size-4" />
            </span>
            {t(item.key)}
          </li>
        ))}
      </ul>
    </section>
  );
};

/* --------------------------- value propositions --------------------------- */

/** Small product card laid over a photo, so each claim shows the thing itself. */
const Overlay = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    aria-hidden
    className={cn(
      "border-border bg-card text-foreground absolute w-64 rounded-2xl border p-4 shadow-(--shadow-high)",
      className,
    )}
  >
    {children}
  </div>
);

const NotebookOverlay = () => {
  const t = useTranslations("home.overlay");
  return (
    <>
      <div className="text-foreground-muted flex items-center justify-between text-xs">
        <span className="font-mono">churn.ipynb</span>
        <span className="flex items-center gap-1">
          <Play className="size-3" /> {t("ready")}
        </span>
      </div>
      <p className="mt-3 truncate font-mono text-xs">{SAMPLE_CODE[0]}</p>
      <p className="mt-1.5 truncate font-mono text-xs">{SAMPLE_CODE[1]}</p>
      <p className="border-border mt-2 border-t pt-2 font-mono text-sm font-semibold">0.8734</p>
    </>
  );
};

const ExerciseOverlay = () => {
  const t = useTranslations("home.overlay");
  return (
    <>
      <p className="text-foreground-muted text-xs">{t("exerciseHeading")}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {[t("check1"), t("check2"), t("check3")].map((check) => (
          <li className="flex items-center gap-2" key={check}>
            <span className="bg-success-solid grid size-4.5 place-items-center rounded-full text-white">
              <Check className="size-3" strokeWidth={3} />
            </span>
            {check}
          </li>
        ))}
      </ul>
      <p className="text-success mt-3 text-sm font-semibold">{t("passed")}</p>
    </>
  );
};

const LeaderboardOverlay = () => {
  const t = useTranslations("home.overlay");
  const format = useFormatter();
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Trophy className="size-4" /> {t("leaderboard")}
      </p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {[0.912, 0.897, 0.873].map((score, index) => (
          <li
            className={cn(
              "flex items-center gap-3 rounded-lg px-2 py-1.5",
              index === 2 && "bg-primary-soft",
            )}
            key={score}
          >
            <span className="w-3 font-mono">{format.number(index + 1)}</span>
            {index === 2 ? (
              <span className="flex-1 font-medium">{t("you")}</span>
            ) : (
              <span className="bg-muted h-2 flex-1 rounded-full" />
            )}
            <span className="font-mono">
              {format.number(score, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
};

const TokensOverlay = () => {
  const t = useTranslations("home.overlay");
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <Flame className="size-4" /> {t("streak", { days: 14 })}
        </span>
        <span className="bg-amber-soft text-amber-soft-foreground rounded-full px-2 py-0.5 font-mono text-xs font-semibold">
          +50
        </span>
      </div>
      <p className="text-foreground-muted mt-2 text-xs">{t("quizPassed")}</p>
      <p className="mt-3 flex items-center gap-2 text-sm">
        <Coins className="size-4" /> {t("spend")}
      </p>
    </>
  );
};

interface Proposition {
  key: "doing" | "proof" | "real" | "earn";
  photo: Photo;
  accent: AccentToken;
  overlay: ReactNode;
  href: string;
}

const PROPOSITIONS: Proposition[] = [
  {
    key: "doing",
    photo: PHOTOS.coding,
    accent: "violet",
    overlay: <NotebookOverlay />,
    href: "/courses",
  },
  {
    key: "proof",
    photo: PHOTOS.studying,
    accent: "amber",
    overlay: <ExerciseOverlay />,
    href: "/courses",
  },
  {
    key: "real",
    photo: PHOTOS.analyst,
    accent: "sky",
    overlay: <LeaderboardOverlay />,
    href: "/competitions",
  },
  {
    key: "earn",
    photo: PHOTOS.earning,
    accent: "lime",
    overlay: <TokensOverlay />,
    href: "/pricing",
  },
];

/** The core value propositions as alternating photo + copy rows. */
export const Propositions = () => {
  const t = useTranslations("home.propositions");
  const tp = useTranslations("photos");
  return (
    <section className="container mx-auto space-y-24 px-4 py-20 lg:space-y-32 lg:px-8 lg:py-28">
      <SectionHeading lede={t("lede")} title={t("title")} />
      {PROPOSITIONS.map((item, index) => {
        const flip = index % 2 === 1;
        return (
          <FadeIn className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20" key={item.key}>
            <div className={cn("relative", flip && "lg:order-2")}>
              {flip ? (
                <Circle accent={item.accent} className="absolute -end-8 -top-8" size={140} />
              ) : (
                <HalfMoon accent={item.accent} className="absolute -start-8 -bottom-8" size={140} />
              )}
              <div
                className={cn(
                  "relative aspect-4/3 overflow-hidden rounded-3xl p-2.5",
                  ACCENT_CLASSES[item.accent].soft,
                )}
              >
                <div className="relative h-full overflow-hidden rounded-2xl">
                  <Image
                    alt={tp(item.photo.alt)}
                    className="object-cover"
                    fill
                    sizes="(min-width: 1024px) 45vw, 100vw"
                    src={item.photo.src}
                  />
                </div>
              </div>
              <Overlay
                className={cn("hidden sm:block", flip ? "-start-6 -bottom-8" : "-end-6 -bottom-8")}
              >
                {item.overlay}
              </Overlay>
            </div>
            <div className={cn(flip && "lg:order-1")}>
              <p
                className={cn(
                  "inline-flex rounded-full px-3 py-1 text-sm font-medium",
                  ACCENT_CLASSES[item.accent].soft,
                )}
              >
                {t(`${item.key}.eyebrow`)}
              </p>
              <h3 className="font-display text-foreground mt-5 text-3xl font-semibold tracking-tight lg:text-5xl">
                {t(`${item.key}.title`)}
              </h3>
              <p className="text-foreground-muted mt-5 max-w-lg text-lg leading-relaxed">
                {t(`${item.key}.body`)}
              </p>
              <ul className="mt-6 space-y-3">
                {(["point1", "point2", "point3"] as const).map((point) => (
                  <li className="text-foreground flex items-center gap-3" key={point}>
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full",
                        ACCENT_CLASSES[item.accent].tile,
                      )}
                    >
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    {t(`${item.key}.${point}`)}
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-8" shape="pill" variant="secondary">
                <Link href={item.href}>
                  {t(`${item.key}.cta`)}
                  <ButtonArrow />
                </Link>
              </Button>
            </div>
          </FadeIn>
        );
      })}
    </section>
  );
};

/* ----------------------------------- B2B ----------------------------------- */

const TEAM_POINTS = [
  { icon: Users, key: "point1" },
  { icon: BookOpen, key: "point2" },
  { icon: BarChart3, key: "point3" },
  { icon: Coins, key: "point4" },
] as const;

export const Teams = () => {
  const t = useTranslations("home.teams");
  const tp = useTranslations("photos");
  return (
    <section className="container mx-auto px-4 py-20 lg:px-8 lg:py-28" id="teams">
      <div className="bg-teal-soft text-teal-soft-foreground relative grid items-center gap-10 overflow-hidden rounded-3xl p-6 lg:grid-cols-2 lg:gap-14 lg:p-10">
        <Ring accent="teal" className="absolute -end-10 -top-10" size={180} />
        <div className="relative aspect-4/3 overflow-hidden rounded-2xl lg:aspect-auto lg:h-full lg:min-h-96">
          <Image
            alt={tp(PHOTOS.team.alt)}
            className="object-cover"
            fill
            sizes="(min-width: 1024px) 45vw, 100vw"
            src={PHOTOS.team.src}
          />
        </div>
        <FadeIn className="relative lg:py-6">
          <p className="bg-teal-tile text-teal-tile-foreground inline-flex rounded-full px-3 py-1 text-sm font-medium">
            {t("eyebrow")}
          </p>
          <h2 className="font-display mt-5 text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed opacity-85">{t("body")}</p>
          <ul className="mt-6 space-y-3">
            {TEAM_POINTS.map((point) => (
              <li className="flex items-start gap-3" key={point.key}>
                <span className="bg-card text-foreground grid size-8 shrink-0 place-items-center rounded-lg">
                  <point.icon className="size-4" />
                </span>
                <span className="pt-1">{t(point.key)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild shape="pill">
              <Link href="/for-teams">
                {t("cta")}
                <ButtonArrow />
              </Link>
            </Button>
            <Button asChild shape="pill" variant="secondary">
              <Link href="/contact">{t("demo")}</Link>
            </Button>
          </div>
        </FadeIn>
      </div>
    </section>
  );
};

/* ------------------------------- instructors ------------------------------- */

/** Portrait cards from `INSTRUCTORS`; left out until there are real ones. */
export const Instructors = () => {
  const t = useTranslations("home.instructors");
  if (INSTRUCTORS.length === 0) return null;
  return (
    <section className="container mx-auto px-4 py-20 lg:px-8 lg:py-28">
      <SectionHeading lede={t("lede")} title={t("title")} />
      <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {INSTRUCTORS.map((person) => (
          <StaggerItem key={person.name}>
            <div
              className={cn(
                "relative aspect-4/5 overflow-hidden rounded-2xl",
                ACCENT_CLASSES[person.accent].soft,
              )}
            >
              <Image
                alt={person.name}
                className="object-cover"
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                src={person.photo}
              />
            </div>
            <h3 className="font-display text-foreground mt-4 text-lg font-semibold">
              {person.name}
            </h3>
            <p className="text-foreground-muted text-sm">
              {person.role} · {t("courses", { count: person.courseCount })}
            </p>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
};

/* ------------------------------- testimonials ------------------------------ */

/** Quotes from `TESTIMONIALS`; left out until there are real ones. */
export const Testimonials = () => {
  const t = useTranslations("home");
  if (TESTIMONIALS.length === 0) return null;
  return (
    <section className="container mx-auto px-4 py-20 lg:px-8 lg:py-28">
      <SectionHeading title={t("testimonials")} />
      <Stagger className="mt-12 grid gap-5 lg:grid-cols-3">
        {TESTIMONIALS.map((item) => (
          <StaggerItem
            className="border-border bg-card flex flex-col gap-6 rounded-2xl border p-7"
            key={item.name}
          >
            <Quote aria-hidden className="text-primary size-6" />
            <p className="text-foreground flex-1 text-lg leading-relaxed">{item.quote}</p>
            <div className="flex items-center gap-3">
              {item.photo ? (
                <Image
                  alt=""
                  className="size-11 rounded-full object-cover"
                  height={44}
                  src={item.photo}
                  width={44}
                />
              ) : (
                <span className="bg-primary-soft text-primary-soft-foreground grid size-11 place-items-center rounded-full font-semibold">
                  {item.name.charAt(0)}
                </span>
              )}
              <div>
                <p className="text-foreground text-sm font-semibold">{item.name}</p>
                <p className="text-foreground-muted text-sm">{item.role}</p>
              </div>
            </div>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
};

/* -------------------------------- final cta -------------------------------- */

export const FinalCta = () => {
  const t = useTranslations("home.finalCta");
  const tp = useTranslations("photos");
  return (
    <section className="container mx-auto px-4 pb-24 lg:px-8 lg:pb-32">
      <FadeIn className="bg-primary-soft text-primary-soft-foreground relative grid items-center gap-10 overflow-hidden rounded-3xl p-8 lg:grid-cols-[1fr_auto] lg:p-14">
        <Circle accent="primary" className="absolute -start-16 -bottom-16" size={200} />
        <div className="relative">
          <h2 className="font-display max-w-2xl text-4xl font-semibold tracking-tight lg:text-6xl">
            {t("title")}
          </h2>
          <p className="mt-5 max-w-xl text-lg opacity-85">{t("body")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild shape="pill" size="lg">
              <Link href="/signup">
                {t("join")}
                <ButtonArrow />
              </Link>
            </Button>
            <Button asChild shape="pill" size="lg" variant="secondary">
              <Link href="/for-teams">{t("teams")}</Link>
            </Button>
          </div>
        </div>
        <div className="relative hidden lg:block">
          <div className="relative size-64 overflow-hidden rounded-full">
            <Image
              alt={tp("graduate")}
              className="object-cover"
              fill
              sizes="16rem"
              src="/assets/marketing/graduate.jpg"
            />
          </div>
          <span className="bg-card text-foreground absolute -start-6 -bottom-2 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-(--shadow-high)">
            <Award className="size-4" /> {t("certificate")}
          </span>
        </div>
      </FadeIn>
    </section>
  );
};
