"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

import { Badge, Button, Label, PageLayout, Skeleton, Textarea, cn } from "@datarango/ui";

import {
  useDecide,
  useReviewDetail,
  type ProctoringOutcome,
  type ReviewScope,
} from "../hooks/proctoring";

const OUTCOMES: ProctoringOutcome[] = ["clean", "flagged", "excused", "invalidated"];
const MIN_RATIONALE = 10;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * One proctored attempt: what was noted and when, any appeal, past decisions,
 * and the decision form. Every outcome needs a reason the learner will read.
 */
export function ProctoringDecisionPage({
  scope,
  sessionId,
}: {
  scope: ReviewScope;
  sessionId: string;
}) {
  const t = useTranslations("courseBuilder.proctoringReview");
  const format = useFormatter();
  const { data, isLoading } = useReviewDetail(scope, sessionId);
  const decide = useDecide(scope, sessionId);
  const [outcome, setOutcome] = useState<ProctoringOutcome | null>(null);
  const [rationale, setRationale] = useState("");

  const back = (
    <Link
      href="/proctoring"
      className="text-muted-foreground hover:text-ink inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft className="size-4" />
      {t("back")}
    </Link>
  );

  if (isLoading || !data) {
    return (
      <PageLayout title={t("title")}>
        {back}
        <Skeleton skeleton="list" count={4} />
      </PageLayout>
    );
  }

  const { session } = data;

  return (
    <PageLayout title={session.title} subtitle={t("learner", { id: session.userId.slice(0, 8) })}>
      {back}

      <div className="border-hairline bg-card flex flex-wrap items-center gap-3 rounded-xs border px-4 py-3 text-sm">
        <Badge variant="secondary">
          {session.reviewState === "decided" && session.outcome
            ? t(`outcome.${session.outcome}`)
            : t(`state.${session.reviewState}`)}
        </Badge>
        <span className="text-muted-foreground">
          {t("started", {
            date: format.dateTime(new Date(session.startedAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </span>
        <span className="text-muted-foreground">{t("noted", { count: session.violations })}</span>
      </div>

      {data.appealReason && (
        <div className="border-hairline bg-card space-y-1 rounded-xs border p-4">
          <p className="text-sm font-medium">{t("appealReason")}</p>
          <p className="text-sm break-words whitespace-pre-wrap">{data.appealReason}</p>
        </div>
      )}

      <div className="border-hairline bg-card rounded-xs border">
        <p className="border-hairline text-muted-foreground border-b px-4 py-2 text-xs font-medium uppercase">
          {t("timeline")}
        </p>
        {data.timeline.length === 0 ? (
          <p className="text-muted-foreground px-4 py-6 text-sm">{t("nothingNoted")}</p>
        ) : (
          <ul className="divide-hairline divide-y">
            {data.timeline.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
                <span className="text-muted-foreground w-14 font-mono text-xs tabular-nums">
                  {clock(entry.atSecond)}
                </span>
                <span className="flex-1">{t(`codes.${entry.code}`)}</span>
                {entry.detail && (
                  <span className="text-muted-foreground max-w-xs truncate text-xs">
                    {entry.detail}
                  </span>
                )}
                <Badge variant={entry.severity === "high" ? "destructive" : "outline"}>
                  {t(`severity.${entry.severity}`)}
                </Badge>
                <span className="text-muted-foreground text-xs">{t(`source.${entry.source}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {data.decisions.length > 0 && (
        <div className="border-hairline bg-card space-y-3 rounded-xs border p-4">
          <p className="text-sm font-medium">{t("decisions")}</p>
          {data.decisions.map((d) => (
            <div key={d.id} className="text-sm">
              <p>
                <span className="font-medium">{t(`outcome.${d.outcome}`)}</span>
                <span className="text-muted-foreground">
                  {" · "}
                  {format.dateTime(new Date(d.decidedAt), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </p>
              <p className="text-muted-foreground break-words whitespace-pre-wrap">{d.rationale}</p>
            </div>
          ))}
        </div>
      )}

      {data.canDecide && (
        <form
          className="border-hairline bg-card space-y-4 rounded-xs border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (outcome) decide.mutate({ outcome, rationale: rationale.trim() });
          }}
        >
          <p className="text-sm font-medium">
            {session.reviewState === "appealed" ? t("decideAppeal") : t("decide")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t("decide")}>
            {OUTCOMES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={outcome === value}
                onClick={() => setOutcome(value)}
                className={cn(
                  "border-hairline rounded-xs border p-3 text-left text-sm transition-colors",
                  outcome === value ? "border-primary-500 bg-muted" : "hover:border-primary-500/40",
                )}
              >
                <p className="font-medium">{t(`outcome.${value}`)}</p>
                <p className="text-muted-foreground mt-0.5 text-xs">{t(`outcomeHint.${value}`)}</p>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="proctoring-rationale">{t("rationale")}</Label>
            <Textarea
              id="proctoring-rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              maxLength={4000}
              rows={4}
            />
            <p className="text-muted-foreground text-xs">{t("rationaleHint")}</p>
          </div>
          <Button
            type="submit"
            disabled={!outcome || rationale.trim().length < MIN_RATIONALE || decide.isPending}
          >
            {decide.isPending ? t("saving") : t("record")}
          </Button>
        </form>
      )}
    </PageLayout>
  );
}
