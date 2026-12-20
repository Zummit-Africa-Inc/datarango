"use client";

import { useFlag } from "@datarango/api";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { CheckCircle2, Clock, Sparkles, XCircle } from "lucide-react";

import { Badge, Button, Input, Textarea, cn } from "@datarango/ui";

import { useGradingHint, type GradingAnswer } from "@/hooks/grading";

/**
 * One answer on the grading screen.
 *
 * Auto-graded answers render read-only beside the ones being marked, so an
 * instructor can see how the rest of the attempt went and can tell at a glance
 * which questions they are and aren't deciding.
 */
export const GradingAnswerRow = ({
  answer,
  index,
  onGrade,
  pending,
  disabled,
}: {
  answer: GradingAnswer;
  index: number;
  onGrade: (points: number, feedback: string) => void;
  pending: boolean;
  disabled: boolean;
}) => {
  const t = useTranslations("console.gradingAnswer");
  const tc = useTranslations("console.common");
  const format = useFormatter();
  const [points, setPoints] = useState(answer.pointsAwarded);
  const [feedback, setFeedback] = useState(answer.feedback ?? "");
  const hint = useGradingHint();
  // Flag key ai.creator-tools (FLAGS.aiCreatorTools once #155 is merged).
  const aiTools = useFlag("ai.creator-tools");

  const outstanding = answer.needsManualGrading && !answer.graded;
  const response = answer.response.join(", ").trim();

  return (
    <li className="border-border bg-card rounded-xs border">
      <div className="flex items-start gap-3 px-4 py-3">
        <span className="text-muted-foreground w-6 shrink-0 pt-0.5 text-xs tabular-nums">
          {format.number(index + 1, { minimumIntegerDigits: 2 })}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-foreground text-sm font-medium">{answer.prompt}</p>

          <div className="mt-2">
            <p className="text-muted-foreground text-xs">{t("theirAnswer")}</p>
            {response ? (
              <p
                className={cn(
                  "text-foreground mt-1 text-sm whitespace-pre-wrap",
                  answer.kind === "codeSnippet" && "bg-muted rounded-xs p-2 font-mono text-xs",
                )}
              >
                {response}
              </p>
            ) : (
              <p className="text-muted-foreground mt-1 text-sm italic">{t("blank")}</p>
            )}
          </div>
        </div>

        <div className="shrink-0 text-end">
          {outstanding ? (
            <Badge variant="outline">
              <Clock className="size-3" />
              {t("toMark")}
            </Badge>
          ) : answer.needsManualGrading ? (
            <Badge variant="ghost">{t("marked")}</Badge>
          ) : answer.pointsAwarded === answer.pointsAvailable ? (
            <Badge variant="success">
              <CheckCircle2 className="size-3" />
              {t("auto")}
            </Badge>
          ) : (
            <Badge variant="ghost">
              <XCircle className="size-3" />
              {t("auto")}
            </Badge>
          )}
          <p className="text-muted-foreground mt-1 text-xs tabular-nums">
            {t("points", {
              points: outstanding ? "—" : String(answer.pointsAwarded),
              total: answer.pointsAvailable,
            })}
          </p>
        </div>
      </div>

      {outstanding && (
        <form
          className="border-border space-y-2 border-t px-4 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            onGrade(points, feedback);
          }}
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-28 space-y-1.5">
              <label className="text-xs font-medium" htmlFor={`points-${answer.answerId}`}>
                {t("pointsLabel")}
              </label>
              <Input
                id={`points-${answer.answerId}`}
                type="number"
                min={0}
                max={answer.pointsAvailable}
                value={points}
                onChange={(e) =>
                  // Clamped here as well as on the server, which refuses
                  // out-of-range with assessment.invalid_points — finding that
                  // out after typing is a worse experience than being unable to.
                  setPoints(
                    Math.max(0, Math.min(answer.pointsAvailable, Number(e.target.value) || 0)),
                  )
                }
              />
            </div>
            <p className="text-muted-foreground pb-2 text-xs">
              {t("outOf", { total: answer.pointsAvailable })}
            </p>
            {response && aiTools && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="ms-auto mb-1"
                disabled={hint.isPending || disabled}
                onClick={() =>
                  hint.mutate(
                    {
                      prompt: answer.prompt,
                      answer: response,
                      pointsAvailable: answer.pointsAvailable,
                      kind: answer.kind,
                    },
                    {
                      onSuccess: (suggested) => {
                        setPoints(suggested.points);
                        setFeedback(suggested.feedback);
                      },
                    },
                  )
                }
              >
                <Sparkles className="size-3.5" />
                {hint.isPending ? t("hint.pending") : t("hint.suggest")}
              </Button>
            )}
          </div>
          {hint.data && (
            <p className="text-muted-foreground text-xs">
              {t("hint.filled", { reasoning: hint.data.reasoning || t("hint.noReasoning") })}
            </p>
          )}
          {hint.error && <p className="text-destructive text-xs">{hint.error.message}</p>}

          <div className="space-y-1.5">
            <label className="text-xs font-medium" htmlFor={`feedback-${answer.answerId}`}>
              {t.rich("feedback", {
                muted: (chunks) => (
                  <span className="text-muted-foreground font-normal">{chunks}</span>
                ),
              })}
            </label>
            <Textarea
              id={`feedback-${answer.answerId}`}
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={t("feedbackPlaceholder")}
            />
            <p className="text-muted-foreground text-xs">{t("feedbackHint")}</p>
          </div>

          <Button type="submit" size="sm" disabled={pending || disabled}>
            {pending ? tc("saving") : t("record")}
          </Button>
        </form>
      )}

      {answer.needsManualGrading && answer.graded && answer.feedback && (
        <p className="border-border text-muted-foreground border-t px-4 py-2 text-xs">
          {t("given", { feedback: answer.feedback })}
        </p>
      )}
    </li>
  );
};
