"use client";

import { useLocale } from "next-intl";

import { useApi } from "@datarango/api";
import { Copilot, PageLayout, type CopilotAnswer } from "@datarango/ui";

/**
 * Staff questions answered from the platform reports: wallets flagged for
 * reward farming, and courses waiting for review. Each report runs with the
 * asker's own staff permissions.
 */
export default function AskPage() {
  const locale = useLocale();
  const ask = useApi.mutation<{ question: string; language: string }, CopilotAnswer>(
    "/staff/ai/ask",
    { toast: { success: undefined, error: false } },
  );

  return (
    <PageLayout
      title="Ask AI"
      subtitle="Questions about platform queues, answered from the reports staff already use."
    >
      <Copilot
        examples={["Which wallets are flagged right now?", "What courses are waiting for review?"]}
        pending={ask.isPending}
        error={ask.error?.message}
        answer={ask.data}
        onAsk={(question) => ask.mutate({ question, language: locale })}
      />
    </PageLayout>
  );
}
