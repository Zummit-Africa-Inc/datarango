import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import {
  TeamsBilling,
  TeamsCta,
  TeamsFeatures,
  TeamsHero,
  TeamsSteps,
} from "@/components/marketing/for-teams";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("meta.forTeams");
  return { title: t("title"), description: t("description") };
};

export default function ForTeamsPage() {
  return (
    <main>
      <TeamsHero />
      <TeamsFeatures />
      <TeamsSteps />
      <TeamsBilling />
      <TeamsCta />
    </main>
  );
}
