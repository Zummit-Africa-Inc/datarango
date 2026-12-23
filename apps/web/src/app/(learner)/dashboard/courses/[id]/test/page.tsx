"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";

import { Badge, Button, PageLayout, Skeleton } from "@datarango/ui";

import { LastAttemptReview, QuizRunner } from "@/components/learning/quiz-runner";
import { useResumeTarget } from "@/components/learning/overview";
import {
  finalTestIdOf,
  useCourseProgress,
  useCourseTree,
  useMyEnrollments,
} from "@/hooks/learning";

/**
 * The end-of-course test.
 *
 * Optional per course. Where a course has one it is the last gate: it opens
 * once every module is complete, and passing it is what completes the course
 * and issues the certificate.
 *
 * The gate is mirrored here so the learner is told why rather than being handed
 * a quiz the server would refuse (`assessment.course_test_locked`). The server
 * re-checks; this exists so the answer arrives before the work, not after it.
 */
export default function CourseTestPage() {
  const params = useParams<{ id: string }>();
  const t = useTranslations("courseTest");
  const courseId = params.id;
  // Set when an attempt is submitted on this visit, so the runner stays up to
  // show its result even though the pass has just closed the test.
  const [submitted, setSubmitted] = useState(false);

  const { data: tree, isLoading } = useCourseTree(courseId);
  const { data: enrollments, isLoading: enrollmentsLoading } = useMyEnrollments();

  const enrollment = useMemo(
    () => (enrollments?.enrollments ?? []).find((e) => e.courseId === courseId),
    [enrollments, courseId],
  );
  const { data: progress, isLoading: progressLoading } = useCourseProgress(courseId, !!enrollment);
  const resume = useResumeTarget(courseId, tree, progress);

  const backToCourse = (
    <Button asChild variant="outline">
      <Link href={`/dashboard/courses/${courseId}`}>{t("back")}</Link>
    </Button>
  );

  // Progress decides locked, open or passed, so nothing is shown until it has
  // loaded: a flash of "locked" to somebody who has finished every module reads
  // as lost work.
  if (isLoading || enrollmentsLoading || progressLoading) {
    return (
      <PageLayout title={t("title")} subtitle={t("loading")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  const testId = finalTestIdOf(tree, progress);

  if (!tree || !testId) {
    return (
      <PageLayout title={t("notFound")} subtitle={t("notFoundHint")}>
        {backToCourse}
      </PageLayout>
    );
  }

  if (!enrollment) {
    return (
      <PageLayout title={t("title")} subtitle={t("enroll")}>
        {backToCourse}
      </PageLayout>
    );
  }

  const testPassed = !!progress?.finalTestPassed;
  const courseDone = !!progress?.completed || !!enrollment.completedAt;
  const modulesDone = !!progress?.modulesCompleted;
  const modulesTotal = progress?.modules.length ?? 0;
  const modulesCompleted = progress?.modules.filter((m) => m.completed).length ?? 0;
  const remaining = modulesTotal - modulesCompleted;

  return (
    <PageLayout
      title={t("pageTitle", { course: tree.course.title })}
      subtitle={t("subtitle")}
      actions={[
        testPassed ? (
          <Badge key="passed" variant="success">
            {t("passed")}
          </Badge>
        ) : (
          <Badge key="modules" variant="outline">
            {t("modulesDone", { done: modulesCompleted, total: modulesTotal })}
          </Badge>
        ),
      ]}
    >
      <Link
        href={`/dashboard/courses/${courseId}`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
      >
        <ArrowLeft className="size-3.5 rtl:rotate-180" />
        {t("overview")}
      </Link>

      {(testPassed || courseDone) && !submitted ? (
        // Done is done: a passed test (or anything in a finished course) takes
        // no more attempts, and the server refuses them too.
        <>
          <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
            <CheckCircle2 className="text-success mx-auto size-8" strokeWidth={1.5} />
            <p className="font-display text-foreground mt-3 text-lg">
              {testPassed ? t("passedTitle") : t("closedTitle")}
            </p>
            <p className="text-muted-foreground mx-auto mt-1 max-w-prose text-sm">
              {testPassed ? t("passedBody") : t("closedBody")}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button asChild>
                <Link href="/dashboard/certificates">{t("viewCertificate")}</Link>
              </Button>
              {backToCourse}
            </div>
          </div>
          {/* The score and every answer stay readable after the test closes. */}
          <LastAttemptReview quizId={testId} context="courseTest" courseId={courseId} />
        </>
      ) : !modulesDone && !submitted ? (
        // Said before the quiz rather than after it: the server would refuse
        // the read and the attempt alike until every module is complete.
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <Lock className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">{t("lockedTitle")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-prose text-sm">
            {t("lockedBody")}
            {remaining > 0 && <> {t("remaining", { count: remaining })}</>}
          </p>
          <Button asChild className="mt-4">
            <Link
              href={
                resume && resume.kind !== "test" ? resume.href : `/dashboard/courses/${courseId}`
              }
            >
              {resume && resume.kind !== "test" ? t("continue") : t("back")}
            </Link>
          </Button>
        </div>
      ) : (
        <QuizRunner
          quizId={testId}
          context="courseTest"
          courseId={courseId}
          courseVersionId={enrollment.courseVersionId}
          // The result stays up after a pass: it is where the learner is told
          // the course is complete and pointed at the certificate.
          onCompleted={() => setSubmitted(true)}
        />
      )}
    </PageLayout>
  );
}
