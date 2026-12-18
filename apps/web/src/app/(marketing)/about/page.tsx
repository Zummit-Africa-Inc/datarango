import { useTranslations } from "next-intl";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";

import {
  ACCENT_CLASSES,
  Button,
  ButtonArrow,
  FadeIn,
  Stagger,
  StaggerItem,
  cn,
  type AccentToken,
} from "@datarango/ui";

import { JoinBand } from "@/components/marketing/feature-preview";
import { PageHero } from "@/components/marketing/page-hero";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.about");
  return { title: t("title"), description: t("description") };
};

const VALUES: { key: "doing" | "proof" | "yours" | "market"; accent: AccentToken }[] = [
  { key: "doing", accent: "violet" },
  { key: "proof", accent: "amber" },
  { key: "yours", accent: "teal" },
  { key: "market", accent: "rose" },
];

const COLLAGE = [PHOTOS.campus, PHOTOS.colleagues, PHOTOS.graduate, PHOTOS.laptop];

export default function AboutPage() {
  const t = useTranslations("about");
  const tp = useTranslations("photos");
  return (
    <main>
      <PageHero
        accent="amber"
        actions={
          <Button asChild shape="pill" size="lg">
            <Link href="/signup">
              {t("cta")}
              <ButtonArrow />
            </Link>
          </Button>
        }
        eyebrow={t("eyebrow")}
        lede={t("lede")}
        photo={PHOTOS.pair}
        title={t("title")}
      />

      <section className="container mx-auto grid items-center gap-14 px-4 pb-24 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <FadeIn className="grid grid-cols-2 gap-4">
          {COLLAGE.map((photo, index) => (
            <div
              className={cn(
                "relative aspect-4/5 overflow-hidden rounded-2xl",
                index % 2 === 1 && "mt-10",
              )}
              key={photo.src}
            >
              <Image
                alt={tp(photo.alt)}
                className="object-cover"
                fill
                sizes="(min-width: 1024px) 22vw, 50vw"
                src={photo.src}
              />
            </div>
          ))}
        </FadeIn>
        <FadeIn delay={0.1}>
          <h2 className="font-display text-foreground text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("storyTitle")}
          </h2>
          <div className="text-foreground-muted mt-6 space-y-4 text-lg leading-relaxed">
            <p>{t("story1")}</p>
            <p>{t("story2")}</p>
            <p>{t("story3")}</p>
          </div>
        </FadeIn>
      </section>

      <section className="container mx-auto px-4 pb-24 lg:px-8 lg:pb-32">
        <FadeIn className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-foreground text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("valuesTitle")}
          </h2>
        </FadeIn>
        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2">
          {VALUES.map((value) => (
            <StaggerItem
              className={cn("rounded-2xl p-7", ACCENT_CLASSES[value.accent].soft)}
              key={value.key}
            >
              <h3 className="font-display text-xl font-semibold">
                {t(`values.${value.key}.title`)}
              </h3>
              <p className="mt-3 leading-relaxed opacity-85">{t(`values.${value.key}.body`)}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <JoinBand />
    </main>
  );
}
