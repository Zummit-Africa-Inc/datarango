"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";

import {
  asDifficulty,
  Badge,
  Button,
  DifficultySelect,
  Input,
  Label,
  PageLayout,
  Skeleton,
  type Difficulty,
} from "@datarango/ui";

import { QuestionImport } from "../components/question-import";
import { GenerateQuestionsDialog } from "../components/generate-questions-dialog";
import {
  QuestionForm,
  cleanDraft,
  emptyDraft,
  type QuestionDraft,
} from "../components/question-form";
import { QuestionCard } from "../components/question-card";
import { ProctoringConfig } from "../components/proctoring-config";
import { QuizAttempts } from "../components/quiz-attempts";
import { QuizPlacementSelect, asQuizPlacement } from "../components/quiz-placement";
import { RewardConfig } from "../components/reward-config";
import { SortableItem, SortableList } from "../components/sortable";
import {
  useAddQuestion,
  usePublishQuiz,
  useQuizForAuthoring,
  useReorderQuestions,
  useUpdateQuiz,
  type QuizPlacement,
} from "../hooks/assessment";

export function QuizPage() {
  const t = useTranslations("courseBuilder.quiz");
  const aiTools = useFlag(FLAGS.aiCreatorTools);
  const proctoringOn = useFlag(FLAGS.proctoring);
  const params = useParams<{ quizId: string }>();
  const quizId = params.quizId;

  const { data: quiz, isLoading } = useQuizForAuthoring(quizId);
  const addQuestion = useAddQuestion(quizId);
  const reorder = useReorderQuestions(quizId);
  const updateQuiz = useUpdateQuiz(quizId);
  const publish = usePublishQuiz(quizId);

  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<QuestionDraft>(emptyDraft);
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);

  const serverQuestions = useMemo(() => quiz?.questions ?? [], [quiz]);

  // A pending drag order wins until the refetch lands. If the question set itself
  // changed (add/remove) the override is stale, so defer to the server list.
  const questions = useMemo(() => {
    if (!pendingOrder) return serverQuestions;
    const byId = new Map(serverQuestions.map((q) => [q.id, q]));
    const ordered = pendingOrder.flatMap((id) => byId.get(id) ?? []);
    return ordered.length === serverQuestions.length ? ordered : serverQuestions;
  }, [serverQuestions, pendingOrder]);

  const published = quiz?.status === "published";
  // Editable until somebody submits it: a recorded score refers to these
  // questions and points, so from then on they stay as they are.
  const frozen = published && (quiz?.attemptsRecorded ?? 0) > 0;

  const applyOrder = (idsInOrder: string[]) => {
    setPendingOrder(idsInOrder);
    reorder.mutate({ questionIds: idsInOrder }, { onSettled: () => setPendingOrder(null) });
  };

  const submitQuestion = () => {
    const cleaned = cleanDraft(draft);
    addQuestion.mutate(
      {
        kind: cleaned.kind,
        prompt: cleaned.prompt.trim(),
        points: cleaned.points,
        options: cleaned.options,
        correct: cleaned.correct,
        requiresManualGrading: cleaned.requiresManualGrading,
        starterCode: cleaned.kind === "notebook" ? cleaned.starterCode : undefined,
      },
      {
        onSuccess: () => {
          setDraft(emptyDraft());
          setAdding(false);
        },
      },
    );
  };

  if (isLoading) {
    return (
      <PageLayout title={t("title")} subtitle={t("loading")}>
        <Skeleton skeleton="table" rows={4} columns={3} />
      </PageLayout>
    );
  }

  if (!quiz) {
    return (
      <PageLayout title={t("notFound")} subtitle={t("notFoundHint")}>
        <Button asChild variant="outline">
          <Link href="/quizzes">{t("back")}</Link>
        </Button>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title={quiz.title}
      subtitle={quiz.description || t("noDescription")}
      actions={[
        <Badge key="status" variant={published ? "success" : "outline"}>
          {published ? t("published") : t("draft")}
        </Badge>,
        ...(frozen
          ? []
          : [
              ...(aiTools
                ? [
                    <GenerateQuestionsDialog
                      key="generate"
                      quizId={quizId}
                      quizTitle={quiz.title}
                    />,
                  ]
                : []),
              <QuestionImport key="import" quizId={quizId} />,
            ]),
        <Button
          key="publish"
          disabled={published || questions.length === 0 || publish.isPending}
          onClick={() => publish.mutate()}
        >
          {publish.isPending ? t("publishing") : t("publish")}
        </Button>,
      ]}
    >
      <Link
        href="/quizzes"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
      >
        <ArrowLeft className="size-3.5" />
        {t("all")}
      </Link>

      {frozen ? (
        <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground font-medium">{t("frozenTitle")}</p>
          <p className="text-muted-foreground mt-1">
            {t("frozenGraded", { count: quiz.attemptsRecorded })}
          </p>
        </div>
      ) : (
        <>
          {published && (
            <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
              <p className="text-foreground font-medium">{t("liveTitle")}</p>
              <p className="text-muted-foreground mt-1">{t("liveBody")}</p>
            </div>
          )}
          <QuizSettings
            passThresholdPercent={quiz.passThresholdPercent}
            maxAttempts={quiz.maxAttempts}
            timeLimitSeconds={quiz.timeLimitSeconds}
            difficulty={asDifficulty(quiz.difficulty)}
            placement={asQuizPlacement(quiz.placement)}
            pending={updateQuiz.isPending}
            onSave={(next) => updateQuiz.mutate(next)}
          />
        </>
      )}

      {/* Deliberately outside the `frozen` branch above. The first submission
          freezes the grading contract — questions and point values — because a
          recorded score must keep meaning what it meant. The reward is not part of that
          contract: it is what the platform pays from now on, and every token
          already granted stays granted. A published quiz is exactly when a
          creator most wants to attach one. */}
      <RewardConfig label={t("reward")} scope="quiz" targetId={quizId} />

      {/* Behind the proctoring flag for new setups; a quiz that is already
          proctored keeps its settings so it can still be changed or turned off. */}
      {(proctoringOn || quiz.proctoring?.enabled) && (
        <ProctoringConfig quizId={quizId} policy={quiz.proctoring} />
      )}

      {!frozen && questions.length === 0 && (
        <div className="border-border bg-muted/40 rounded-xs border px-4 py-3 text-sm">
          <p className="text-foreground font-medium">{t("notReady")}</p>
          <p className="text-muted-foreground mt-1">{t("notReadyBody")}</p>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-display text-foreground text-sm font-medium">
            {t("questions")}{" "}
            <span className="text-muted-foreground font-normal">
              {t("questionsSummary", {
                count: questions.length,
                points: quiz.pointsAvailable,
                pass: quiz.passThresholdPercent,
              })}
            </span>
          </h2>
        </div>

        {questions.length === 0 ? (
          <div className="border-border bg-card rounded-xs border px-6 py-10 text-center">
            <p className="text-muted-foreground text-sm">{t("noQuestions")}</p>
          </div>
        ) : (
          <SortableList ids={questions.map((q) => q.id)} onReorder={applyOrder}>
            {questions.map((question, index) => (
              <SortableItem key={question.id} id={question.id}>
                {(handle) => (
                  <QuestionCard
                    quizId={quizId}
                    question={question}
                    index={index}
                    handle={handle}
                    frozen={!!frozen}
                    removable={!published || questions.length > 1}
                  />
                )}
              </SortableItem>
            ))}
          </SortableList>
        )}
      </div>

      {!frozen &&
        (adding ? (
          <div className="border-border bg-card rounded-xs border p-3">
            <QuestionForm
              draft={draft}
              onChange={setDraft}
              onSubmit={submitQuestion}
              onCancel={() => {
                setAdding(false);
                setDraft(emptyDraft());
              }}
              submitLabel={t("addQuestion")}
              pending={addQuestion.isPending}
            />
          </div>
        ) : (
          <Button variant="outline" onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            {t("addQuestion")}
          </Button>
        ))}

      {published && <QuizAttempts quizId={quizId} />}
    </PageLayout>
  );
}

/**
 * The three rules that decide whether an attempt passes. Editable only while the
 * quiz is a draft — changing the pass mark under a recorded score would rewrite
 * history, which is why publishing freezes it.
 */
const QuizSettings = ({
  passThresholdPercent,
  maxAttempts,
  timeLimitSeconds,
  difficulty,
  placement,
  pending,
  onSave,
}: {
  passThresholdPercent: number;
  maxAttempts: number;
  timeLimitSeconds: number | null;
  difficulty: Difficulty;
  placement: QuizPlacement;
  pending: boolean;
  onSave: (next: {
    passThresholdPercent?: number;
    maxAttempts?: number;
    timeLimitSeconds?: number;
    clearTimeLimit?: boolean;
    difficulty?: Difficulty;
    placement?: QuizPlacement;
  }) => void;
}) => {
  const t = useTranslations("courseBuilder.quiz.rules");
  const tPlacement = useTranslations("courseBuilder.placement");
  const [level, setLevel] = useState<Difficulty>(difficulty);
  const [where, setWhere] = useState<QuizPlacement>(placement);
  const [threshold, setThreshold] = useState(String(passThresholdPercent));
  const [attempts, setAttempts] = useState(String(maxAttempts));
  const [minutes, setMinutes] = useState(
    timeLimitSeconds === null ? "" : String(Math.round(timeLimitSeconds / 60)),
  );

  const thresholdValue = Number(threshold);
  const attemptsValue = Number(attempts);
  const minutesValue = Number(minutes);
  const valid =
    Number.isInteger(thresholdValue) &&
    thresholdValue >= 0 &&
    thresholdValue <= 100 &&
    Number.isInteger(attemptsValue) &&
    attemptsValue >= 0;

  const changed =
    thresholdValue !== passThresholdPercent ||
    attemptsValue !== maxAttempts ||
    (minutes.trim() ? minutesValue * 60 : null) !== timeLimitSeconds ||
    level !== difficulty ||
    where !== placement;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const wantsUntimed = !minutes.trim() || minutesValue <= 0;
    onSave({
      passThresholdPercent: thresholdValue,
      maxAttempts: attemptsValue,
      difficulty: level,
      // Only when changed: the server refuses library-only while a course uses the quiz.
      ...(where !== placement ? { placement: where } : {}),
      // Untimed is a value, not an absent one, so it has to be said explicitly —
      // an omitted field means "leave alone" on this endpoint.
      ...(wantsUntimed ? { clearTimeLimit: true } : { timeLimitSeconds: minutesValue * 60 }),
    });
  };

  return (
    <form onSubmit={save} className="border-border bg-card rounded-xs border p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-28 space-y-1.5">
          <Label htmlFor="settings-threshold">{t("passMark")}</Label>
          <Input
            id="settings-threshold"
            type="number"
            min={0}
            max={100}
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
          />
        </div>
        <div className="w-28 space-y-1.5">
          <Label htmlFor="settings-attempts">{t("attempts")}</Label>
          <Input
            id="settings-attempts"
            type="number"
            min={0}
            value={attempts}
            onChange={(e) => setAttempts(e.target.value)}
          />
        </div>
        <div className="w-32 space-y-1.5">
          <Label htmlFor="settings-minutes">{t("timeLimit")}</Label>
          <Input
            id="settings-minutes"
            type="number"
            min={0}
            placeholder="—"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </div>
        <div className="w-40 space-y-1.5">
          <Label htmlFor="settings-difficulty">{t("difficulty")}</Label>
          <DifficultySelect id="settings-difficulty" value={level} onChange={setLevel} />
        </div>
        <div className="w-56 space-y-1.5">
          <Label htmlFor="settings-placement">{tPlacement("label")}</Label>
          <QuizPlacementSelect id="settings-placement" value={where} onChange={setWhere} />
        </div>
        <Button type="submit" size="sm" variant="outline" disabled={!valid || !changed || pending}>
          {pending ? t("saving") : t("save")}
        </Button>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </div>
    </form>
  );
};
