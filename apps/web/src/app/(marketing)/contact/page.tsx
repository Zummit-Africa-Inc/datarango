import { useTranslations } from "next-intl";
import { Building2, LifeBuoy, Mail } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Button, Stagger, StaggerItem } from "@datarango/ui";

import { PageHero } from "@/components/marketing/page-hero";
import { BUSINESS } from "@/content/legal/business";
import { PHOTOS } from "@/content/marketing";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.contact");
  return { title: t("title"), description: t("description") };
};

const CHANNELS = [
  {
    key: "teams",
    icon: Building2,
    href: `mailto:${BUSINESS.emails.sales}?subject=Demo%20request`,
    email: null,
  },
  {
    key: "support",
    icon: LifeBuoy,
    href: `mailto:${BUSINESS.emails.support}`,
    email: BUSINESS.emails.support,
  },
  {
    key: "other",
    icon: Mail,
    href: `mailto:${BUSINESS.emails.support}`,
    email: BUSINESS.emails.support,
  },
] as const;

export default function ContactPage() {
  const t = useTranslations("contact");
  return (
    <main>
      <PageHero
        accent="sky"
        eyebrow={t("eyebrow")}
        lede={t("lede")}
        photo={PHOTOS.laptop}
        title={t("title")}
      />

      <section className="container mx-auto px-4 pb-24 lg:px-8">
        <Stagger className="grid gap-4 lg:grid-cols-3">
          {CHANNELS.map((channel) => (
            <StaggerItem
              className="border-border bg-card flex flex-col rounded-2xl border p-7"
              key={channel.key}
            >
              <span className="bg-sky-tile text-sky-tile-foreground grid size-11 place-items-center rounded-xl">
                <channel.icon className="size-5" strokeWidth={1.75} />
              </span>
              <h2 className="font-display text-foreground mt-5 text-xl font-semibold">
                {t(`channels.${channel.key}.title`)}
              </h2>
              <p className="text-foreground-muted mt-3 flex-1 leading-relaxed">
                {t(`channels.${channel.key}.body`)}
              </p>
              <Button asChild className="mt-6 w-full" shape="pill" variant="secondary">
                <a href={channel.href}>{channel.email ?? t("demo")}</a>
              </Button>
            </StaggerItem>
          ))}
        </Stagger>
      </section>
    </main>
  );
}
