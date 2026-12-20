"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { useState } from "react";

import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

/** What dr.ai.rpc.analytics.ask returns. */
export interface CopilotAnswer {
  /** The report the answer came from; null when no report answers the question. */
  template: string | null;
  params: Record<string, number | string>;
  columns: { key: string; kind: string }[];
  rows: Record<string, unknown>[];
  narrative: string;
  /** When unanswered: the reports the catalog can answer from (template names). */
  suggestions: string[];
}

/** How the app shows the ids in a report: names it already has, never sent to the model. */
export interface CopilotNames {
  member?: (id: string) => string;
  creator?: (id: string) => string;
  course?: (id: string) => string;
}

/**
 * Ask a question, get a report. The numbers come straight from the report the
 * AI picked; the AI only chooses the report and writes the summary above it.
 */
export const Copilot = ({
  onAsk,
  pending,
  error,
  answer,
  examples,
  names = {},
}: {
  onAsk: (question: string) => void;
  pending: boolean;
  error?: string | null;
  answer?: CopilotAnswer | null;
  examples: string[];
  names?: CopilotNames;
}) => {
  const t = useTranslations("copilot");
  const [question, setQuestion] = useState("");

  const ask = (text: string) => {
    const q = text.trim();
    if (!q || pending) return;
    setQuestion(q);
    onAsk(q);
  };

  return (
    <div className="space-y-6">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <Textarea
          rows={2}
          maxLength={1000}
          value={question}
          aria-label={t("placeholder")}
          placeholder={t("placeholder")}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask(question);
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending || !question.trim()}>
            <Sparkles className="size-4" />
            {pending ? t("asking") : t("ask")}
          </Button>
          {examples.map((example) => (
            <Button
              key={example}
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => ask(example)}
            >
              {example}
            </Button>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">{t("how")}</p>
      </form>

      {error && <p className="text-destructive text-sm">{error}</p>}
      {answer && <AnswerView answer={answer} names={names} />}
    </div>
  );
};

/** Report and column names come from the server: unknown ones show as sent. */
const useLabel = () => {
  const t = useTranslations("copilot");
  return (group: "reports" | "columns", key: string) => {
    const id = `${group}.${key}` as Parameters<typeof t>[0];
    return t.has(id) ? t(id) : key;
  };
};

const AnswerView = ({ answer, names }: { answer: CopilotAnswer; names: CopilotNames }) => {
  const t = useTranslations("copilot");
  const label = useLabel();
  const format = useFormatter();

  const cell = (kind: string, value: unknown) => {
    if (value === null || value === undefined || value === "") return "—";
    const id = String(value);
    switch (kind) {
      case "member":
        return names.member?.(id) ?? id.slice(0, 8);
      case "creator":
        return names.creator?.(id) ?? id.slice(0, 8);
      case "course":
        return names.course?.(id) ?? id.slice(0, 8);
      case "percent":
        return typeof value === "number" ? format.number(value, { style: "percent" }) : id;
      case "number":
        return typeof value === "number" ? format.number(value) : id;
      case "date": {
        const d = new Date(id);
        return Number.isNaN(d.getTime()) ? id : format.dateTime(d, { dateStyle: "medium" });
      }
      default:
        return typeof value === "boolean" ? (value ? t("yes") : t("no")) : id;
    }
  };

  return (
    <section className="border-border bg-card space-y-4 rounded-xs border p-4" aria-live="polite">
      <p className="text-foreground text-sm whitespace-pre-wrap">{answer.narrative}</p>
      {answer.template ? (
        <>
          <p className="text-muted-foreground text-xs">
            {t("source", { report: label("reports", answer.template) })}
          </p>
          {answer.rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noRows")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted-foreground border-border border-b text-xs">
                    {answer.columns.map((c) => (
                      <th
                        key={c.key}
                        className={`py-1.5 pe-3 font-normal ${c.kind === "number" || c.kind === "percent" ? "text-end" : "text-start"}`}
                      >
                        {label("columns", c.key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {answer.rows.map((row, i) => (
                    <tr key={i} className="border-border border-b last:border-0">
                      {answer.columns.map((c) => (
                        <td
                          key={c.key}
                          className={`text-foreground py-1.5 pe-3 ${c.kind === "number" || c.kind === "percent" ? "text-end tabular-nums" : ""}`}
                        >
                          {c.key === "metric"
                            ? label("columns", String(row[c.key]))
                            : cell(
                                c.key === "value" && row.metric === "completionRate"
                                  ? "percent"
                                  : c.kind,
                                row[c.key],
                              )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        answer.suggestions.length > 0 && (
          <div className="space-y-1">
            <p className="text-muted-foreground text-xs">{t("canAnswer")}</p>
            <ul className="text-muted-foreground list-disc space-y-1 ps-5 text-sm">
              {answer.suggestions.map((s) => (
                <li key={s}>{label("reports", s)}</li>
              ))}
            </ul>
          </div>
        )
      )}
    </section>
  );
};
