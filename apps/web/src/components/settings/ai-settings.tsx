"use client";

import { useFormatter, useTranslations } from "next-intl";

import { Label, Switch } from "@datarango/ui";

import { usePersonalAi, usePersonalAiUsage, useSetPersonalAi } from "@/hooks/ai";

/** The learner's own AI switch. AI is opt-in: off until they turn it on. */
export const AiSettings = () => {
  const t = useTranslations("settings.ai");
  const format = useFormatter();
  const { data } = usePersonalAi();
  const set = useSetPersonalAi();
  const on = data?.aiEnabled ?? false;
  const { data: usage } = usePersonalAiUsage(on);

  return (
    <section className="border-hairline rounded-xs border p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base">{t("title")}</h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">{t("body")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Label htmlFor="personal-ai" className="text-sm">
            {on ? t("on") : t("off")}
          </Label>
          <Switch
            id="personal-ai"
            checked={on}
            disabled={!data || set.isPending}
            onCheckedChange={(next) => set.mutate({ enabled: next })}
          />
        </div>
      </div>
      <ul className="text-muted-foreground mt-4 max-w-prose list-disc space-y-1.5 ps-5 text-sm">
        <li>{t("free", { tokens: format.number(data?.dailyTokens ?? 0) })}</li>
        <li>{t("tokens")}</li>
        <li>{t("org")}</li>
        <li>{t("privacy")}</li>
      </ul>
      {on && usage?.usage && (
        <p className="text-muted-foreground mt-3 text-xs">
          {t("used", {
            used: format.number(usage.usage.tokensUsed),
            limit: format.number(usage.usage.dailyLimit ?? data?.dailyTokens ?? 0),
          })}
        </p>
      )}
    </section>
  );
};
