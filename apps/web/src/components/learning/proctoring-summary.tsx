"use client";

import { ShieldCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { Button, Textarea } from "@datarango/ui";

import { useAppealProctoring, useProctoringSummary } from "@/hooks/assessment";
import type { ProctoringSummary } from "@/hooks/assessment";

const MIN_REASON = 10;

/**
 * What proctoring noted on one of the learner's attempts, the reviewer's
 * decision and reason once there is one, and the single appeal they may make.
 * Counts per rule only: never timestamps or evidence.
 */
export const ProctoringSummaryPanel = ({ attemptId }: { attemptId: string }) => {
  const { data } = useProctoringSummary(attemptId);
  if (!data) return null;
  return <Panel summary={data} attemptId={attemptId} />;
};

const Panel = ({ summary, attemptId }: { summary: ProctoringSummary; attemptId: string }) => {
  const t = useTranslations("quiz.proctoringResult");
  const format = useFormatter();
  const appeal = useAppealProctoring(summary.sessionId, attemptId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const noted = summary.rules.reduce((sum, r) => sum + r.count, 0);

  return (
    <div className="border-border bg-card space-y-3 rounded-xs border p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="text-muted-foreground size-4" />
        <p className="font-display text-foreground text-sm">{t("title")}</p>
        <span className="text-muted-foreground ml-auto text-xs">
          {summary.reviewState === "decided" && summary.outcome
            ? t(`outcome.${summary.outcome}`)
            : t(`state.${summary.reviewState}`)}
        </span>
      </div>

      {noted === 0 ? (
        <p className="text-muted-foreground text-sm">{t("nothingNoted")}</p>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">{t("noted", { count: noted })}</p>
          <ul className="text-muted-foreground list-disc space-y-0.5 pl-5 text-sm">
            {summary.rules.map((rule) => (
              <li key={rule.code}>
                {t(`codes.${rule.code}`)} × {rule.count}
              </li>
            ))}
          </ul>
        </>
      )}

      {summary.rationale && (
        <p className="text-sm break-words">{t("reason", { reason: summary.rationale })}</p>
      )}

      {summary.appealedAt && (
        <p className="text-muted-foreground text-xs">
          {t("appealed", {
            date: format.dateTime(new Date(summary.appealedAt), { dateStyle: "medium" }),
          })}
        </p>
      )}

      {summary.canAppeal && !open && (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          {t("appeal")}
        </Button>
      )}

      {summary.canAppeal && open && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            appeal.mutate({ reason: reason.trim() }, { onSuccess: () => setOpen(false) });
          }}
        >
          <p className="text-sm font-medium">{t("appealTitle")}</p>
          <p className="text-muted-foreground text-xs">{t("appealHint")}</p>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={2000}
            rows={4}
            aria-label={t("appealTitle")}
          />
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={reason.trim().length < MIN_REASON || appeal.isPending}
            >
              {appeal.isPending ? t("sending") : t("send")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
