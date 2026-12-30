"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Suspense } from "react";
import Link from "next/link";
import { Clock, ListChecks } from "lucide-react";

import {
  Badge,
  listParam,
  ListToolbar,
  PageLayout,
  Pagination,
  Skeleton,
  useListParams,
} from "@datarango/ui";

import { QUIZ_DIFFICULTIES, useDiscoverQuizzes, type QuizLibraryItem } from "@/hooks/assessment";

const PAGE_SIZE = 12;

export default function QuizzesPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="list" rows={6} />}>
      <QuizzesList />
    </Suspense>
  );
}

const QuizzesList = () => {
  const t = useTranslations("quizzes");
  const td = useTranslations("difficulty");
  const { params, set, reset } = useListParams({
    q: listParam.string(),
    // The API takes one level, so this is single-select.
    difficulty: listParam.manyOf(QUIZ_DIFFICULTIES),
    page: listParam.number(1),
  });
  const { q: submitted, page } = params;
  const difficulty = params.difficulty.at(-1);
  const filtered = Boolean(submitted || difficulty);

  const { data, isLoading } = useDiscoverQuizzes({
    search: submitted,
    difficulty,
    page,
    pageSize: PAGE_SIZE,
  });

  const quizzes = data?.quizzes ?? [];
  const total = data?.total ?? 0;

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <ListToolbar
        search={{ value: submitted, onChange: (q) => set({ q }), placeholder: t("search") }}
        filters={[
          {
            key: "difficulty",
            label: td("label"),
            options: QUIZ_DIFFICULTIES.map((value) => ({ value, label: td(value) })),
            value: difficulty ? [difficulty] : [],
            onChange: (value) =>
              set({ difficulty: QUIZ_DIFFICULTIES.filter((d) => d === value.at(-1)) }),
          },
        ]}
        onClearAll={reset}
      />

      {isLoading ? (
        <Skeleton skeleton="list" count={6} />
      ) : quizzes.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-display text-foreground text-lg">
            {filtered ? t("noMatch") : t("none")}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            {filtered ? t("noMatchHint") : t("noneHint")}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => (
            <QuizCard key={quiz.quizId} quiz={quiz} />
          ))}
        </div>
      )}

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        noun="quiz"
        onPageChange={(next) => set({ page: next })}
      />
    </PageLayout>
  );
};

const QuizCard = ({ quiz }: { quiz: QuizLibraryItem }) => {
  const t = useTranslations("quizzes.card");
  const td = useTranslations("difficulty");
  const format = useFormatter();
  const exhausted = quiz.maxAttempts > 0 && quiz.attemptsUsed >= quiz.maxAttempts;

  return (
    <Link
      href={`/dashboard/quizzes/${quiz.quizId}`}
      className="border-border bg-card hover:border-primary/40 flex flex-col rounded-xs border p-5 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-foreground text-lg leading-snug">{quiz.title}</h2>
        {/*
          Awaiting review outranks the others: a learner with a submission
          being marked has neither passed nor merely "attempted", and telling
          them either would be wrong in the same breath.
        */}
        {quiz.awaitingReview ? (
          <Badge variant="outline">{t("marking")}</Badge>
        ) : quiz.passed ? (
          <Badge variant="success">{t("passed")}</Badge>
        ) : (
          quiz.attemptsUsed > 0 && <Badge variant="outline">{t("attempted")}</Badge>
        )}
      </div>

      <p className="text-muted-foreground mt-2 line-clamp-2 flex-1 text-sm leading-relaxed">
        {quiz.description || t("noDescription")}
      </p>

      <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="text-foreground font-medium">{td(quiz.difficulty)}</span>
        <span className="inline-flex items-center gap-1">
          <ListChecks className="size-3.5" />
          {t("questions", { count: quiz.questionCount })}
        </span>
        <span>
          {t("toPass", {
            percent: format.number(quiz.passThresholdPercent / 100, { style: "percent" }),
          })}
        </span>
        {quiz.timeLimitSeconds !== null && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {t("minutes", { count: Math.round(quiz.timeLimitSeconds / 60) })}
          </span>
        )}
      </div>

      {/*
        Best score is null until they submit something. Rendering that as 0%
        would tell a learner they scored nothing on a quiz they have never
        opened, so the untouched case says nothing at all.
      */}
      {quiz.attemptsUsed > 0 && (
        <p className="text-muted-foreground mt-2 text-xs">
          {/*
            bestScorePercent is null while the only attempt is still being
            marked — the server excludes pending attempts from the aggregate on
            purpose, since their score is just the auto-graded floor.
          */}
          {quiz.bestScorePercent === null
            ? t("notScored")
            : t("best", {
                percent: format.number(quiz.bestScorePercent / 100, { style: "percent" }),
              })}{" "}
          ·{" "}
          {quiz.maxAttempts > 0
            ? t("attemptsUsed", { used: quiz.attemptsUsed, count: quiz.maxAttempts })
            : t("attempts", { count: quiz.attemptsUsed })}
        </p>
      )}

      <span className="text-primary mt-4 text-sm font-medium">
        {quiz.awaitingReview
          ? t("viewSubmission")
          : exhausted
            ? t("review")
            : quiz.attemptsUsed > 0
              ? t("tryAgain")
              : t("start")}
      </span>
    </Link>
  );
};
