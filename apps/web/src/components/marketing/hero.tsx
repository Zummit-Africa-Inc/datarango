"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import {
  ACCENT_CLASSES,
  Button,
  ButtonArrow,
  Circle,
  FadeIn,
  HalfMoon,
  Ring,
  Sparkle,
  Stagger,
  StaggerItem,
  cn,
} from "@datarango/ui";

import { HERO_PHOTOS } from "@/content/marketing";

// Staggered heights for the card row: middle card highest.
const OFFSETS = ["lg:mt-12", "lg:mt-4", "lg:mt-0", "lg:mt-4", "lg:mt-12"];

/**
 * Landing hero (§7.1): centred proof pill, one-colour two-line headline,
 * subhead, pill CTA, then a staggered row of five photo cards framed in
 * accent colours (`HERO_PHOTOS`).
 */
export const Hero = ({ courseCount }: { courseCount: number | null }) => {
  const t = useTranslations("home.hero");
  const tp = useTranslations("photos");
  return (
    <section className="relative overflow-hidden">
      <Circle
        accent="amber"
        className="absolute -start-20 -top-16 hidden opacity-70 md:block"
        size={220}
      />
      <Ring accent="violet" className="absolute -end-10 top-24 hidden md:block" size={140} />
      <div className="container mx-auto px-4 pt-14 pb-20 text-center lg:px-8 lg:pt-20 lg:pb-28">
        <FadeIn>
          <p className="border-border bg-card text-foreground-muted mx-auto inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm">
            <Sparkle accent="primary" size={14} tone="solid" />
            {courseCount ? t("pillCourses", { count: courseCount }) : t("pillFree")}
          </p>
          <h1 className="font-display text-foreground mx-auto mt-6 max-w-4xl text-5xl leading-[1.05] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
            {t.rich("headline", { br: () => <br /> })}
          </h1>
          <p className="text-foreground-muted mx-auto mt-6 max-w-xl text-lg leading-relaxed">
            {t("subhead")}
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
            <Button asChild shape="pill" size="lg">
              <Link href="/signup">
                {t("cta")}
                <ButtonArrow />
              </Link>
            </Button>
            <Link
              className="text-foreground text-base font-medium underline-offset-4 hover:underline"
              href="/for-teams"
            >
              {t("teams")}
            </Link>
          </div>
        </FadeIn>

        <Stagger className="mx-auto mt-16 grid max-w-6xl grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5">
          {HERO_PHOTOS.slice(0, 5).map((photo, index) => (
            <StaggerItem
              className={cn(
                "relative",
                OFFSETS[index],
                index === 3 && "sm:hidden lg:block",
                index === 4 && "hidden lg:block",
              )}
              key={photo.src}
            >
              {index % 2 === 0 ? (
                <Circle
                  accent={photo.accent}
                  className="absolute -start-5 -top-5 -z-10"
                  size={90}
                />
              ) : (
                <HalfMoon
                  accent={photo.accent}
                  className="absolute -end-5 -bottom-5 -z-10"
                  size={90}
                />
              )}
              <div
                className={cn(
                  "relative aspect-3/4 overflow-hidden rounded-3xl p-2",
                  ACCENT_CLASSES[photo.accent].soft,
                )}
              >
                <div className="relative h-full overflow-hidden rounded-2xl">
                  <Image
                    alt={tp(photo.alt)}
                    className="object-cover"
                    fill
                    priority={index < 3}
                    sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                    src={photo.src}
                  />
                </div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
};
