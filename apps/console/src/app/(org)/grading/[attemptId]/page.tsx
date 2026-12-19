"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";

import { useOrgGradeAnswer, useOrgGradingAttempt, type GradeAnswerResult } from "@/hooks/grading";
import { Badge, Button, PageLayout, Skeleton } from "@datarango/ui";
import { GradingAnswerRow } from "@/components/grading-answer";
import { useActiveOrg, usePermission } from "@datarango/auth";
import { memberLabel, useOrgMembers } from "@/hooks/orgs";

/**
 * One member's submission, opened for marking.
 *
 * No answer key on this screen and none sent by the server: the quiz may belong
 * to a creator this organization has nothing to do with, and marking a written
 * answer means reading it on its merits.
 */
export default function GradeAttemptPage() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params.attemptId;

  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.gradeAttempt");
  const tg = useTranslations("console.grading");
  const format = useFormatter();
  const canGrade = usePermission("org.grading.grade");
  const canViewMembers = usePermission("org.members.view");

  const { data: attempt, isLoading } = useOrgGradingAttempt(
    canGrade ? activeOrgId : null,
    attemptId,
  );
  const { data: members } = useOrgMembers(canViewMembers ? activeOrgId : null);
  const grade = useOrgGradeAnswer(activeOrgId, attemptId);

  // Held locally so the outcome survives the refetch that drops this attempt
  // out of the queue.
  const [outcome, setOutcome] = useState<GradeAnswerResult | null>(null);

  const learner = useMemo(
    () => (members ?? []).find((m) => m.userId === attempt?.userId),
    [members, attempt],
  );

  if (!canGrade) {
    return (
      <PageLayout title={tg("title")}>
        <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground font-medium">{tg("noAccess")}</p>
          <p className="text-muted-foreground mt-1">
            {t.rich("needs", {
              code: () => <code className="font-mono">org.grading.grade</code>,
            })}
          </p>
        </div>
      </PageLayout>
    );
  }

  if (isLoading) {
    return (
      <PageLayout title={tg("title")}>
        <Skeleton skeleton="list" count={4} />
      </PageLayout>
    );
  }

  if (!attempt) {
    return (
      <PageLayout title={tg("title")}>
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-display text-foreground text-lg">{t("notYours")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">{t("notYoursBody")}</p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/grading">{t("backToQueue")}</Link>
          </Button>
        </div>
      </PageLayout>
    );
  }

  const outstanding = attempt.answers.filter((a) => a.needsManualGrading && !a.graded).length;
  const who = learner ? memberLabel(learner) : `${attempt.userId.slice(0, 8)}…`;

  return (
    <PageLayout
      title={attempt.quizTitle}
      subtitle={t("submitted", {
        who,
        when: format.dateTime(new Date(attempt.submittedAt), {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      })}
    >
      <Button asChild size="sm" variant="ghost" className="self-start">
        <Link href="/grading">
          <ArrowLeft className="size-4 rtl:rotate-180" />
          {t("queue")}
        </Link>
      </Button>

      {outcome?.finalised ? (
        <div
          className={`border-border bg-card flex items-start gap-3 rounded-xs border p-5 ${
            outcome.passed ? "border-success/40" : "border-warning/40"
          }`}
        >
          {outcome.passed ? (
            <CheckCircle2 className="text-success mt-0.5 size-5 shrink-0" />
          ) : (
            <XCircle className="text-warning mt-0.5 size-5 shrink-0" />
          )}
          <div>
            <p className="font-display text-foreground text-lg">
              {t("marked", {
                result: outcome.passed ? "passed" : "failed",
                score: outcome.scorePercent / 100,
              })}
            </p>
            <p className="text-muted-foreground mt-1 text-sm">
              {/*
                "Will update", not "has updated": this request cannot write the
                learner's progress rows, so a consumer applies it moments later.
                Claiming their module is complete would be a promise this screen
                can't keep.
              */}
              {outcome.courseProgressQueued ? t("progressQueued") : t("noCourse")}
            </p>
          </div>
        </div>
      ) : (
        <div className="border-border bg-card flex flex-wrap items-center gap-3 rounded-xs border px-4 py-3">
          <Badge variant="outline">{t("left", { count: outstanding })}</Badge>
          <p className="text-muted-foreground text-sm">
            {/*
              The running score is only what the auto-graded questions already
              earned. Saying so stops an instructor reading it as a verdict they
              are about to rubber-stamp.
            */}
            {t("soFar", {
              awarded: attempt.pointsAwarded,
              available: attempt.pointsAvailable,
              threshold: attempt.passThresholdPercent / 100,
            })}
          </p>
        </div>
      )}

      <ul className="space-y-2">
        {attempt.answers.map((answer, index) => (
          <GradingAnswerRow
            key={answer.answerId}
            answer={answer}
            index={index}
            pending={grade.isPending}
            disabled={outcome?.finalised ?? false}
            onGrade={(points, feedback) =>
              grade.mutate(
                {
                  answerId: answer.answerId,
                  pointsAwarded: points,
                  feedback: feedback || undefined,
                },
                { onSuccess: setOutcome },
              )
            }
          />
        ))}
      </ul>
    </PageLayout>
  );
}
