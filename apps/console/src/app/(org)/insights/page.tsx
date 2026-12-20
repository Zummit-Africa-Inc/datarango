"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { FLAGS, useApi, useFlagState } from "@datarango/api";
import { useActiveOrg } from "@datarango/auth";
import { Copilot, FeatureOff, Loader, PageLayout, type CopilotAnswer } from "@datarango/ui";

import { useCourseTitles } from "@/hooks/course-titles";
import { useOrgMembers } from "@/hooks/orgs";

/**
 * Ask questions about the organization's learning in plain language. The AI
 * only picks one of the org's reports and summarizes it; the table is the
 * report itself, run with the asker's own permissions.
 */
/** Ask AI for the organization, behind the ai.copilots flag. */
export default function InsightsPage() {
  const { on, loading } = useFlagState(FLAGS.aiCopilots);
  if (loading) return <Loader />;
  if (!on) return <FeatureOff />;
  return <Insights />;
}

function Insights() {
  const t = useTranslations("console.insights");
  const locale = useLocale();
  const { activeOrgId } = useActiveOrg();
  const titles = useCourseTitles(activeOrgId);
  const { data: members } = useOrgMembers(activeOrgId);
  const ask = useApi.mutation<
    { question: string; language: string; courseTitles: Record<string, string> },
    CopilotAnswer
  >("/ai/analytics/ask", { toast: { success: undefined, error: false } });

  const names = useMemo(() => {
    const people = new Map((members ?? []).map((m) => [m.userId, m.displayName ?? m.email ?? ""]));
    return {
      member: (id: string) => people.get(id) || t("unknownMember"),
      course: (id: string) => titles.get(id) ?? t("unknownCourse"),
    };
  }, [members, titles, t]);

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <Copilot
        examples={[t("examples.behind"), t("examples.courses"), t("examples.trend")]}
        pending={ask.isPending}
        error={ask.error?.message}
        answer={ask.data}
        names={names}
        onAsk={(question) =>
          ask.mutate({
            question,
            language: locale,
            courseTitles: Object.fromEntries([...titles.entries()].slice(0, 200)),
          })
        }
      />
    </PageLayout>
  );
}
