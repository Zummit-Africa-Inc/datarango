"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { ApiError } from "@datarango/api";
import { Button, Label, Markdown, Switch, Textarea } from "@datarango/ui";

import {
  askHelper,
  createHelperSession,
  usePersonalAi,
  usePersonalAiUsage,
  useSetPersonalAi,
  type HelperCitation,
} from "@/hooks/ai";

interface Turn {
  role: "user" | "assistant";
  text: string;
  citations?: HelperCitation[];
  failed?: boolean;
}

/**
 * The study helper beside a lesson. AI is opt-in: until the learner turns it
 * on (here or in settings) the panel explains what they get — a free daily
 * allowance, nothing billed — and runs nothing.
 */
export const StudyHelper = ({ courseId, lessonId }: { courseId: string; lessonId: string }) => {
  const t = useTranslations("lesson.helper");
  const format = useFormatter();
  const locale = useLocale();
  const { data: personal } = usePersonalAi();
  const setPersonal = useSetPersonalAi();
  const on = personal?.aiEnabled ?? false;
  const { data: usage } = usePersonalAiUsage(on);

  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef<string | null>(null);

  if (!personal) return null;

  const ask = async () => {
    const question = draft.trim();
    if (!question || busy) return;
    setDraft("");
    setBusy(true);
    setTurns((all) => [...all, { role: "user", text: question }, { role: "assistant", text: "" }]);
    const update = (change: (turn: Turn) => Turn) =>
      setTurns((all) => [...all.slice(0, -1), change(all[all.length - 1]!)]);
    try {
      session.current ??= (await createHelperSession(courseId)).session.sessionId;
      await askHelper(
        session.current,
        { content: question, lessonId, language: locale },
        {
          onStart: (citations) => update((turn) => ({ ...turn, citations })),
          onText: (text) => update((turn) => ({ ...turn, text: turn.text + text })),
          onError: (message) =>
            update((turn) => ({ ...turn, text: message || t("failed"), failed: true })),
        },
      );
    } catch (error) {
      const message = error instanceof ApiError ? error.message : t("failed");
      update((turn) => ({ ...turn, text: message, failed: true }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border-border bg-card space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-foreground flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="size-4" />
          {t("title")}
        </h2>
        <div className="flex items-center gap-2">
          <Label htmlFor="helper-ai" className="text-xs">
            {on ? t("on") : t("off")}
          </Label>
          <Switch
            id="helper-ai"
            checked={on}
            disabled={setPersonal.isPending}
            onCheckedChange={(next) => setPersonal.mutate({ enabled: next })}
          />
        </div>
      </div>

      {!on ? (
        <div className="text-muted-foreground space-y-2 text-sm">
          <p>{t("offBody")}</p>
          <p>{t("allowance", { tokens: format.number(personal.dailyTokens) })}</p>
          <p className="text-xs">{t("privacy")}</p>
        </div>
      ) : (
        <>
          {usage?.usage && (
            <p className="text-muted-foreground text-xs">
              {t("used", {
                used: format.number(usage.usage.tokensUsed),
                limit: format.number(usage.usage.dailyLimit ?? personal.dailyTokens),
              })}
            </p>
          )}
          <div className="max-h-96 space-y-3 overflow-y-auto" aria-live="polite">
            {turns.length === 0 && <p className="text-muted-foreground text-sm">{t("empty")}</p>}
            {turns.map((turn, i) => (
              <div
                key={i}
                className={
                  turn.role === "user"
                    ? "bg-muted text-foreground rounded-md px-3 py-2 text-sm"
                    : turn.failed
                      ? "text-destructive text-sm"
                      : "text-foreground text-sm"
                }
              >
                {turn.role === "assistant" && !turn.failed ? (
                  turn.text ? (
                    <Markdown>{turn.text}</Markdown>
                  ) : (
                    <span className="text-muted-foreground">{t("thinking")}</span>
                  )
                ) : (
                  turn.text
                )}
                {turn.citations && turn.citations.length > 0 && (
                  <p className="text-muted-foreground mt-1 text-xs">
                    {t("sources", { lessons: turn.citations.map((c) => c.lessonTitle).join(", ") })}
                  </p>
                )}
              </div>
            ))}
          </div>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void ask();
            }}
          >
            <Textarea
              rows={2}
              maxLength={4000}
              value={draft}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask();
                }
              }}
            />
            <Button type="submit" size="sm" disabled={busy || !draft.trim()}>
              {t("ask")}
            </Button>
          </form>
        </>
      )}
    </section>
  );
};
