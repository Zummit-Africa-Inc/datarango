import { Hero } from "@/components/marketing/hero";
import { getTranslations } from "next-intl/server";
import { PricingPlans } from "@/components/marketing/pricing";
import {
  FinalCta,
  Instructors,
  Propositions,
  ProofStrip,
  Teams,
  Testimonials,
} from "@/components/marketing/sections";
import { getPriceBook, guessCurrency } from "@/lib/price-book";
import { getPublicCatalog } from "@/lib/public-catalog";

// Rendered per request: prerendering at build time would bake in an empty
// catalogue (the gateway isn't reachable from the image build). The catalogue
// fetch itself is cached for five minutes, and a failed fetch isn't cached.
export const dynamic = "force-dynamic";

/**
 * Home (§7.1): people and value propositions first. The course count in the
 * hero comes from the public catalogue; photos, instructors and testimonials
 * from `content/marketing.ts`. A section with nothing real to show is left out.
 */
export default async function Home() {
  const t = await getTranslations("home.pricing");
  const [catalog, book, currency] = await Promise.all([
    getPublicCatalog(1),
    getPriceBook(),
    guessCurrency(),
  ]);

  return (
    <main>
      <Hero courseCount={catalog?.total || null} />
      <ProofStrip />
      <Propositions />
      <Instructors />
      <Testimonials />
      <Teams />
      <section className="container mx-auto px-4 pt-4 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="font-display text-foreground text-3xl font-semibold tracking-tight lg:text-5xl">
            {t("title")}
          </h2>
          <p className="text-foreground-muted mt-4 text-lg">{t("lede")}</p>
        </div>
      </section>
      <PricingPlans book={book} initialCurrency={currency} />
      <FinalCta />
    </main>
  );
}
