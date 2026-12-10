import { useTranslations } from "next-intl";
import { Rss } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Button, FadeIn } from "@datarango/ui";

import { PageIntro } from "@/components/marketing/page-intro";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.blog");
  return { title: t("title"), description: t("description") };
};

export default function BlogPage() {
  const t = useTranslations("blog");
  return (
    <main>
      <PageIntro eyebrow={t("eyebrow")} title={t("title")} lede={t("lede")} />

      <section className="container mx-auto px-4 pb-24 lg:px-8">
        <FadeIn className="border-border bg-card mx-auto max-w-2xl rounded-2xl border p-12 text-center">
          <Rss className="text-primary mx-auto size-10" strokeWidth={1.5} />
          <h2 className="font-display mt-6 text-2xl font-semibold">{t("soonTitle")}</h2>
          <p className="text-foreground-muted mx-auto mt-3 max-w-md leading-relaxed">
            {t("soonBody")}
          </p>
          <Button asChild className="mt-8">
            <a href="/signup">{t("join")}</a>
          </Button>
        </FadeIn>
      </section>
    </main>
  );
}
