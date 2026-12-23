"use client";

import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

import { useQueryClient } from "@tanstack/react-query";

import { Badge, Button, Input, Markdown, Textarea, cn } from "@datarango/ui";
import { CodeEditor } from "@datarango/notebook";

import { ProctoringSummaryPanel } from "@/components/learning/proctoring-summary";
import { ProctorBar, ProctorGate, useQuizProctor } from "@/components/learning/quiz-proctor";
import {
  useAttempt,
  useMyAttempts,
  useQuiz,
  useSubmitQuiz,
  type AttemptAnswerDetail,
  type AttemptDetail,
  type AttemptContext,
  type AttemptResult,
  type AttemptStatus,
  type QuizQuestion,
  type QuizReadContext,
  type QuizTakeView,
  type TestReport,
} from "@/hooks/assessment";

/**
 * The shared quiz runner — one component for every attempt context
 * (standalone from the library, a quiz lesson, a module's end-of-module
 * exercise, a course's end-of-course test). The context only changes what the
 * read and the submission carry and what the result screen can honestly claim
 * afterwards.
 *
 * Answers autosave to localStorage as they're entered: a half-finished attempt
 * survives a reload or an accidental navigation, which matters most on a timed
 * quiz where restarting means losing the clock.
 */
export interface QuizRunnerProps {
  quizId: string;
  context: AttemptContext;
  courseId?: string;
  courseVersionId?: string;
  lessonId?: string;
  moduleId?: string;
  /** Fires after a submission so the host page can refresh progress. */
  onCompleted?: (result: AttemptResult) => void;
}

type Answers = Record<string, string[]>;

const draftKey = (quizId: string, context: AttemptContext, scopeId?: string) =>
  `dr:quiz-draft:${quizId}:${context}:${scopeId ?? "none"}`;

/**
 * Where in the course the quiz is read from. A quiz placed only in courses is
 * not found without it, so every course-bound read sends it; a library read
 * sends nothing.
 */
const readContext = (
  context: AttemptContext,
  courseId?: string,
  lessonId?: string,
  moduleId?: string,
): QuizReadContext | undefined =>
  context === "standalone" || !courseId ? undefined : { context, courseId, lessonId, moduleId };

export const QuizRunner = ({
  quizId,
  context,
  courseId,
  courseVersionId,
  lessonId,
  moduleId,
  onCompleted,
}: QuizRunnerProps) => {
  const t = useTranslations("quiz");
  const format = useFormatter();
  const { data: quiz, isLoading } = useQuiz(
    quizId,
    readContext(context, courseId, lessonId, moduleId),
  );
  const submit = useSubmitQuiz(quizId);
  const proctoring = quiz?.proctoring?.enabled ? quiz.proctoring : undefined;
  const proctor = useQuizProctor(proctoring, { quizId, courseId });

  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  // The learner chose to try again instead of looking at their last attempt.
  const [retaking, setRetaking] = useState(false);
  const last = useLastAttempt(quizId, context, courseId);
  const storageKey = draftKey(
    quizId,
    context,
    lessonId ?? moduleId ?? (context === "courseTest" ? courseId : undefined),
  );

  // Restore a draft on mount. Guarded because a malformed or foreign value in
  // localStorage must not take the runner down.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setAnswers(JSON.parse(saved) as Answers);
    } catch {
      // Ignore — an unreadable draft just means starting fresh.
    }
  }, [storageKey]);

  useEffect(() => {
    if (result) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {
      // Storage full or blocked; autosave is a convenience, not a requirement.
    }
  }, [answers, storageKey, result]);

  const setAnswer = useCallback((questionId: string, value: string[]) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }, []);

  const attemptsLeft = useMemo(() => {
    if (!quiz || quiz.maxAttempts === 0) return null;
    return Math.max(0, quiz.maxAttempts - quiz.attemptsUsed);
  }, [quiz]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // A notebook question nobody typed into still submits what its editor
    // shows — the starter code — rather than nothing.
    const responses: Answers = { ...answers };
    for (const question of quiz?.questions ?? []) {
      if (question.kind === "notebook" && !responses[question.id]?.length) {
        responses[question.id] = [question.starterCode];
      }
    }
    submit.mutate(
      {
        context,
        courseId,
        courseVersionId,
        lessonId,
        moduleId,
        responses,
        ...(proctoring
          ? {
              violations: proctor.violations,
              ...(proctor.sessionId ? { proctoringSessionId: proctor.sessionId } : {}),
            }
          : {}),
      },
      {
        onSuccess: (attempt) => {
          proctor.stop();
          setResult(attempt);
          // The attempt is graded and stored server-side now; keeping the draft
          // would repopulate a finished quiz on the next visit.
          try {
            window.localStorage.removeItem(storageKey);
          } catch {
            /* nothing to recover from */
          }
          onCompleted?.(attempt);
        },
      },
    );
  };

  if (isLoading) {
    return <p className="text-muted-foreground text-sm">{t("loading")}</p>;
  }

  if (!quiz) {
    return (
      <p className="text-muted-foreground border-border bg-card rounded-xs border px-4 py-8 text-center text-sm">
        {/* A quiz placed only in courses is not found from the library. */}
        {context === "standalone" ? t("unavailableStandalone") : t("unavailable")}
      </p>
    );
  }

  const exhausted = attemptsLeft === 0;
  const retry = () => {
    proctor.stop();
    setResult(null);
    setRetaking(true);
  };
  // A pass closes a course quiz; a library quiz can be practised until the
  // attempt limit.
  const canRetry = (attempt: AttemptResult) =>
    !exhausted && (context === "standalone" || !attempt.passed);

  if (result) {
    return (
      <QuizResult
        quiz={quiz}
        result={result}
        context={context}
        courseId={courseId}
        onRetry={canRetry(result) ? retry : undefined}
      />
    );
  }

  // Coming back to a quiz: show how the last attempt went (score and every
  // answer) before offering it again. It used to show only on the visit the
  // attempt was submitted, and a reload lost it.
  if (last && !retaking) {
    return (
      <QuizResult
        quiz={quiz}
        result={last}
        context={context}
        courseId={courseId}
        alwaysDetail
        heading={t("result.lastAttempt")}
        onRetry={canRetry(last) ? retry : undefined}
      />
    );
  }

  // Proctored: say what's checked and get camera/fullscreen before the questions show.
  if (proctoring && !proctor.started && !exhausted) {
    return <ProctorGate policy={proctoring} proctor={proctor} title={quiz.title} />;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {proctoring && <ProctorBar policy={proctoring} proctor={proctor} />}
      <div className="border-border bg-card rounded-xs border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-foreground text-lg">{quiz.title}</h2>
          <div className="flex items-center gap-2 text-xs">
            <Badge variant="outline">
              {t("passAt", {
                percent: format.number(quiz.passThresholdPercent / 100, { style: "percent" }),
              })}
            </Badge>
            {attemptsLeft !== null && (
              <Badge variant={exhausted ? "destructive" : "ghost"}>
                {exhausted ? t("noAttemptsLeft") : t("attemptsLeft", { count: attemptsLeft })}
              </Badge>
            )}
          </div>
        </div>
        {quiz.description && (
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{quiz.description}</p>
        )}
        {context === "standalone" && (
          <p className="text-muted-foreground mt-3 flex items-start gap-1.5 text-xs">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            {/* Being explicit here avoids a nasty surprise later. */}
            {t("libraryWarning")}
          </p>
        )}
      </div>

      {quiz.questions.map((question, index) => (
        <QuestionField
          key={question.id}
          question={question}
          index={index}
          value={answers[question.id] ?? []}
          onChange={(value) => setAnswer(question.id, value)}
          disabled={exhausted}
        />
      ))}

      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-xs">{t("autosave")}</p>
        <Button type="submit" disabled={submit.isPending || exhausted}>
          {submit.isPending ? t("submitting") : t("submit")}
        </Button>
      </div>
    </form>
  );
};

/* -------------------------------- questions -------------------------------- */

const QuestionField = ({
  question,
  index,
  value,
  onChange,
  disabled,
}: {
  question: QuizQuestion;
  index: number;
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
}) => {
  const t = useTranslations("quiz.question");
  const format = useFormatter();
  return (
    <fieldset className="border-border bg-card rounded-xs border p-4" disabled={disabled}>
      <legend className="sr-only">{t("legend", { n: index + 1 })}</legend>
      <div className="flex items-start gap-3">
        <span className="text-muted-foreground w-6 shrink-0 text-xs tabular-nums">
          {format.number(index + 1, { minimumIntegerDigits: 2 })}
        </span>
        <div className="min-w-0 flex-1">
          {question.kind === "notebook" ? (
            // Exercise prompts are written like lesson text: code, lists, data.
            <Markdown className="text-foreground text-sm">{question.prompt}</Markdown>
          ) : (
            <p className="text-foreground text-sm font-medium">{question.prompt}</p>
          )}
          <p className="text-muted-foreground mt-0.5 text-xs">
            {t("points", { count: question.points })}
            {question.kind === "multiSelect" && ` · ${t("selectAll")}`}
          </p>

          <div className="mt-3 space-y-2">
            {question.kind === "mcq" &&
              question.options.map((option) => (
                <label className="flex items-center gap-2 text-sm" key={option.id}>
                  <input
                    type="radio"
                    name={question.id}
                    checked={value[0] === option.id}
                    onChange={() => onChange([option.id])}
                  />
                  <span>{option.text}</span>
                </label>
              ))}

            {question.kind === "multiSelect" &&
              question.options.map((option) => (
                <label className="flex items-center gap-2 text-sm" key={option.id}>
                  <input
                    type="checkbox"
                    checked={value.includes(option.id)}
                    onChange={(e) =>
                      onChange(
                        e.target.checked
                          ? [...value, option.id]
                          : value.filter((id) => id !== option.id),
                      )
                    }
                  />
                  <span>{option.text}</span>
                </label>
              ))}

            {question.kind === "shortAnswer" && (
              <Input
                aria-label={t("answerLabel", { n: index + 1 })}
                value={value[0] ?? ""}
                onChange={(e) => onChange([e.target.value])}
                placeholder={t("answerPlaceholder")}
              />
            )}

            {question.kind === "notebook" && (
              <div className="border-border bg-muted/40 overflow-hidden rounded-xs border">
                <CodeEditor
                  value={value[0] ?? question.starterCode}
                  language="python"
                  onChange={(code) => onChange([code])}
                  placeholder={t("pythonPlaceholder")}
                />
                <p className="border-border text-muted-foreground border-t px-3 py-1.5 text-xs">
                  {t("hiddenTests")}
                </p>
              </div>
            )}

            {question.kind === "codeSnippet" && (
              <Textarea
                aria-label={t("answerLabel", { n: index + 1 })}
                className="font-mono text-xs"
                rows={5}
                value={value[0] ?? ""}
                onChange={(e) => onChange([e.target.value])}
                placeholder={t("codePlaceholder")}
              />
            )}
          </div>
        </div>
      </div>
    </fieldset>
  );
};

/* --------------------------------- result ---------------------------------- */

export const QuizResult = ({
  quiz,
  result: submitted,
  context,
  courseId,
  alwaysDetail = false,
  heading,
  onRetry,
}: {
  quiz: QuizTakeView;
  result: AttemptResult;
  context: AttemptContext;
  /** The course a passed end-of-course test links back to. */
  courseId?: string;
  /** Read the full attempt even without notebook questions (a past attempt's review). */
  alwaysDetail?: boolean;
  /** A line above the verdict, e.g. "Your last attempt". */
  heading?: string;
  /** Offered when the attempt didn't pass and attempts remain. */
  onRetry?: () => void;
}) => {
  const t = useTranslations("quiz.result");
  // Notebook answers are graded after the submit returns, by a test run on the
  // notebook service. Their attempt is re-read (and polled while tests run) so
  // the screen follows it to a verdict and can show each test.
  const hasNotebook = quiz.questions.some((q) => q.kind === "notebook");
  const proctored = !!quiz.proctoring?.enabled;
  const { data: detail } = useAttempt(
    submitted.attemptId,
    hasNotebook || alwaysDetail || proctored,
  );

  const status: AttemptStatus = detail?.status ?? submitted.status;
  const passed = detail?.passed ?? submitted.passed;
  const scorePercent = detail?.scorePercent ?? submitted.scorePercent;
  const pointsAwarded = detail?.pointsAwarded ?? submitted.pointsAwarded;
  const pointsAvailable = detail?.pointsAvailable ?? submitted.pointsAvailable;
  const answers = detail?.answers ?? null;
  // Held for a proctoring reviewer (no verdict yet), or voided by one.
  const held = (detail?.proctoringHeld ?? submitted.proctoringHeld) === true;
  const invalidated = detail?.invalidated === true;
  const tp = useTranslations("quiz.proctoringResult");

  // The pass (and its course progress) is applied server-side when the tests
  // land, after the submit already invalidated these — so refresh them again.
  const queryClient = useQueryClient();
  const wasTesting = useRef(submitted.status === "pendingAutoGrade");
  useEffect(() => {
    if (wasTesting.current && status !== "pendingAutoGrade") {
      wasTesting.current = false;
      for (const key of [
        ["learning-progress"],
        ["learning-certificates"],
        ["assessment-attempts"],
      ]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    }
  }, [status, queryClient]);

  // An attempt with tests running or a question under review has no verdict.
  // Reading `passed` then would render a perfectly good submission as "not
  // passed yet" and show a score that is only the floor already earned.
  const testing = status === "pendingAutoGrade";
  const reviewing = status === "pendingReview";
  const awaiting = answers
    ? answers.filter((a) => a.awaitingReview).length
    : submitted.answers.filter((a) => a.awaitingReview).length;

  return (
    <div className="space-y-4">
      {heading && <p className="text-muted-foreground text-xs font-medium uppercase">{heading}</p>}
      <div
        className={cn(
          "border-border bg-card flex items-start gap-3 rounded-xs border p-5",
          testing || reviewing
            ? "border-info/40"
            : passed
              ? "border-success/40"
              : "border-warning/40",
        )}
      >
        {testing ? (
          <Loader2 className="text-info mt-0.5 size-5 shrink-0 animate-spin" />
        ) : reviewing ? (
          <Clock className="text-info mt-0.5 size-5 shrink-0" />
        ) : passed ? (
          <CheckCircle2 className="text-success mt-0.5 size-5 shrink-0" />
        ) : (
          <XCircle className="text-warning mt-0.5 size-5 shrink-0" />
        )}
        <div>
          <p className="font-display text-foreground text-lg">
            {testing
              ? t("testing")
              : reviewing && held
                ? tp("heldTitle")
                : reviewing
                  ? t("reviewing")
                  : invalidated
                    ? tp("invalidatedTitle")
                    : passed
                      ? t("passed")
                      : t("notPassed")}
          </p>

          {testing ? (
            <p className="text-muted-foreground mt-1 text-sm">
              {t("testingBody", { title: quiz.title })}
            </p>
          ) : reviewing && held ? (
            <p className="text-muted-foreground mt-1 text-sm">
              {tp("heldBody", { title: quiz.title })}
            </p>
          ) : invalidated ? (
            <p className="text-muted-foreground mt-1 text-sm">
              {tp("invalidatedBody", { title: quiz.title })}
            </p>
          ) : reviewing ? (
            <>
              <p className="text-muted-foreground mt-1 text-sm">
                {t("reviewingBody", { title: quiz.title, count: awaiting })}
              </p>
              {/* Deliberately no percentage: the auto-graded floor would read as
                  a final mark and it can only go up from here. */}
              <p className="text-muted-foreground mt-2 text-xs">
                {t("undecided", { left: pointsAvailable - pointsAwarded, total: pointsAvailable })}
              </p>
              {context !== "standalone" && (
                <p className="text-muted-foreground mt-2 text-sm">{t("progressAfterMarking")}</p>
              )}
            </>
          ) : (
            <>
              <p className="text-muted-foreground mt-1 text-sm">
                {t("score", {
                  title: quiz.title,
                  points: pointsAwarded,
                  total: pointsAvailable,
                  percent: scorePercent,
                })}
              </p>

              {/* Say plainly whether this counted, rather than leaving it implied. */}
              {passed && context !== "standalone" && (
                <p className="text-success mt-2 text-sm">
                  {/* Passing the end-of-course test is what completes the course. */}
                  {context === "courseTest"
                    ? detail || submitted.courseProgressAdvanced
                      ? t("courseComplete")
                      : t("notEnrolled")
                    : detail
                      ? t("counts")
                      : submitted.courseProgressAdvanced
                        ? t("progressUpdated")
                        : t("notEnrolled")}
                </p>
              )}
              {passed && context === "standalone" && (
                <p className="text-muted-foreground mt-2 text-sm">{t("fromLibrary")}</p>
              )}
            </>
          )}
        </div>
      </div>

      {proctored && <ProctoringSummaryPanel attemptId={submitted.attemptId} />}

      <div className="border-border bg-card rounded-xs border">
        <p className="border-border text-muted-foreground border-b px-4 py-2 text-xs font-medium uppercase">
          {t("perQuestion")}
        </p>
        <ul className="divide-border divide-y px-4">
          {(answers ?? submitted.answers).map((answer, index) => (
            <AnswerRow
              key={answer.questionId}
              index={index}
              answer={answer}
              detail={answers ? (answer as AttemptAnswerDetail) : null}
            />
          ))}
        </ul>
      </div>

      {onRetry && !testing && !reviewing && (
        <Button type="button" onClick={onRetry}>
          {t("tryAgain")}
        </Button>
      )}

      {context === "courseTest" && courseId && passed && !testing && !reviewing && !invalidated && (
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link href="/dashboard/certificates">{t("viewCertificate")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/dashboard/courses/${courseId}`}>{t("backToCourse")}</Link>
          </Button>
        </div>
      )}
    </div>
  );
};

/** An attempt's full read-back, in the shape the result screen takes. */
const toResult = (detail: AttemptDetail, attemptsUsed: number): AttemptResult => ({
  attemptId: detail.attemptId,
  quizId: detail.quizId,
  passed: detail.passed,
  scorePercent: detail.scorePercent,
  pointsAwarded: detail.pointsAwarded,
  pointsAvailable: detail.pointsAvailable,
  attemptsUsed,
  courseProgressAdvanced: detail.passed,
  status: detail.status,
  answers: detail.answers.map((a) => ({
    questionId: a.questionId,
    correct: a.correct,
    pointsAwarded: a.pointsAwarded,
    pointsAvailable: a.pointsAvailable,
    awaitingReview: a.awaitingReview,
  })),
});

/**
 * The learner's most recent submitted attempt at this quiz in this place
 * (this course's lesson, exercise or end-of-course test, or the library), or
 * null if they have none yet.
 */
const useLastAttempt = (
  quizId: string,
  context: AttemptContext,
  courseId?: string,
): AttemptResult | null => {
  const { data } = useMyAttempts(quizId);
  const attempts = (data?.attempts ?? []).filter(
    (a) =>
      a.submittedAt &&
      a.contextKind === context &&
      (context === "standalone" || !courseId || a.courseId === courseId),
  );
  const latest = attempts[0] ?? null;
  const { data: detail } = useAttempt(latest?.id ?? null, !!latest);
  return detail ? toResult(detail, attempts.length) : null;
};

/**
 * The last attempt's score and per-question review, for a quiz that can't be
 * taken again (passed, or the course is finished). Renders nothing until the
 * learner has an attempt here.
 */
export const LastAttemptReview = ({
  quizId,
  context,
  courseId,
  lessonId,
  moduleId,
}: {
  quizId: string;
  context: AttemptContext;
  courseId?: string;
  lessonId?: string;
  moduleId?: string;
}) => {
  const t = useTranslations("quiz.result");
  const { data: quiz } = useQuiz(quizId, readContext(context, courseId, lessonId, moduleId));
  const last = useLastAttempt(quizId, context, courseId);
  if (!quiz || !last) return null;
  return (
    <QuizResult
      quiz={quiz}
      result={last}
      context={context}
      courseId={courseId}
      alwaysDetail
      heading={t("lastAttempt")}
    />
  );
};

const AnswerRow = ({
  index,
  answer,
  detail,
}: {
  index: number;
  answer: {
    questionId: string;
    correct: boolean;
    pointsAwarded: number;
    pointsAvailable: number;
    awaitingReview: boolean;
  };
  detail: AttemptAnswerDetail | null;
}) => {
  const t = useTranslations("quiz.result");
  const awaitingTests = detail?.awaitingTests ?? false;
  const pending = awaitingTests || answer.awaitingReview;
  return (
    <li className="py-2 text-sm">
      <div className="flex items-center gap-3">
        {awaitingTests ? (
          <Loader2 className="text-info size-4 shrink-0 animate-spin" />
        ) : answer.awaitingReview ? (
          <Clock className="text-info size-4 shrink-0" />
        ) : answer.correct ? (
          <CheckCircle2 className="text-success size-4 shrink-0" />
        ) : (
          <XCircle className="text-muted-foreground size-4 shrink-0" />
        )}
        <span className="flex-1">
          {t("question", { n: index + 1 })}
          {awaitingTests && <span className="text-muted-foreground"> · {t("runningTests")}</span>}
        </span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {pending && !detail?.testReport
            ? t("pointsPending", { total: answer.pointsAvailable })
            : t("points", { points: answer.pointsAwarded, total: answer.pointsAvailable })}
        </span>
      </div>
      {detail?.testReport && <TestReportView report={detail.testReport} />}
      {detail?.feedback && (
        <p className="text-muted-foreground ms-7 mt-1.5 text-xs">
          <span className="text-foreground font-medium">{t("markerNote")}</span> {detail.feedback}
        </p>
      )}
    </li>
  );
};

/** One line per test; the failure message is the author's assert message. */
const TestReportView = ({ report }: { report: TestReport }) => {
  const t = useTranslations("quiz.result");
  if ("error" in report) {
    return (
      <div className="ms-7 mt-2">
        <p className="text-foreground text-xs font-medium">{t("didNotFinish")}</p>
        <pre className="bg-destructive/5 text-foreground mt-1 overflow-x-auto rounded-xs px-2 py-1.5 text-xs whitespace-pre-wrap">
          {report.error}
        </pre>
      </div>
    );
  }
  return (
    <div className="ms-7 mt-2">
      <p className="text-muted-foreground text-xs">
        {t("testsPassed", { passed: report.passed, count: report.total })}
      </p>
      {report.tests && (
        <ul className="mt-1 space-y-0.5">
          {report.tests.map((test) => (
            <li key={test.name} className="flex items-start gap-2 text-xs">
              {test.passed ? (
                <CheckCircle2 className="text-success mt-0.5 size-3.5 shrink-0" />
              ) : (
                <XCircle className="text-warning mt-0.5 size-3.5 shrink-0" />
              )}
              <span className="min-w-0">
                <code className="text-foreground">{test.name}</code>
                {!test.passed && test.message && (
                  <span className="text-muted-foreground block wrap-break-word">
                    {test.message}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
