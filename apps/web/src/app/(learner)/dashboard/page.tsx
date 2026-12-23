"use client";

import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Activity,
  CalendarClock,
  CheckCircle2,
  FileBadge,
  Flame,
  ListChecks,
  Play,
  Trophy,
} from "lucide-react";

import {
  useBadges,
  useLeaderboard,
  useStanding,
  useWeeklyActivity,
  type DailyActivity,
} from "@/hooks/economy";
import { useMyAttempts, type QuizAttempt } from "@/hooks/assessment";
import { BadgeArt } from "@/components/achievements/badge-art";
import { CourseCard } from "@/components/learning/course-card";
import { useDiscoverCompetitions } from "@/hooks/arena";
import {
  useCourseProgress,
  useCourseTree,
  useDiscoverCourses,
  useMyCertificates,
  useMyEnrollments,
  type Enrollment,
} from "@/hooks/learning";
import {
  Badge,
  BarChart,
  Button,
  CatalogueThumbnail,
  EmptyState,
  ProgressBar,
  ProgressRing,
  Shimmer,
  StatCard,
  UserAvatar,
  cn,
} from "@datarango/ui";

const RECOMMENDED = 4;
const RECENT_ATTEMPTS = 5;

/** Learner home (§7.2). Every number on it comes from a service; nothing is placeholder data. */
export default function DashboardPage() {
  const t = useTranslations("learnerHome");
  const { data: enrolled, isLoading: enrollmentsLoading } = useMyEnrollments();
  const { data: certificates } = useMyCertificates();
  const { data: attempts } = useMyAttempts();
  const { data: standing } = useStanding();
  // One discovery read serves both the recommendations and the enrolled-id
  // check; a per-course lookup would be an N+1 on the landing page.
  const { data: catalogue } = useDiscoverCourses({ pageSize: 24 });

  const enrollments = useMemo(() => enrolled?.enrollments ?? [], [enrolled]);
  const enrolledIds = useMemo(() => new Set(enrollments.map((e) => e.courseId)), [enrollments]);
  const inProgress = useMemo(
    () =>
      enrollments
        .filter((e) => e.completedAt === null)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [enrollments],
  );
  const recommended = useMemo(
    () => (catalogue?.courses ?? []).filter((c) => !enrolledIds.has(c.id)).slice(0, RECOMMENDED),
    [catalogue, enrolledIds],
  );
  const attemptList = attempts?.attempts ?? [];
  const [current, ...others] = inProgress;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        {standing && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-rose-soft text-rose-soft-foreground inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold">
              <Flame aria-hidden="true" className="size-4" />
              {standing.currentStreak > 0
                ? t("streak", { days: standing.currentStreak })
                : t("startStreak")}
            </span>
            <span className="bg-violet-soft text-violet-soft-foreground inline-flex h-8 items-center gap-2 rounded-full px-3 text-sm font-semibold">
              {t("level", { level: standing.level })}
              <ProgressBar
                value={(standing.xpIntoLevel / Math.max(1, standing.xpForLevel)) * 100}
                accent="violet"
                size="sm"
                label={t("levelProgress", {
                  xp: standing.xpIntoLevel,
                  needed: standing.xpForLevel,
                  next: standing.level + 1,
                })}
                className="w-20"
              />
            </span>
          </div>
        )}

        {enrollmentsLoading ? (
          <Shimmer className="h-48 rounded-lg" />
        ) : current ? (
          <ContinueHero enrollment={current} />
        ) : (
          <EmptyState
            icon={BookOpenCheck}
            accent="lime"
            title={enrollments.length > 0 ? t("empty.allDoneTitle") : t("empty.noneTitle")}
            hint={enrollments.length > 0 ? t("empty.allDoneHint") : t("empty.noneHint")}
            action={
              <Button asChild size="sm">
                <Link href="/dashboard/courses">{t("browseCourses")}</Link>
              </Button>
            }
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          <StatCard
            label={t("stats.lessons")}
            value={standing?.lessonsCompleted ?? "–"}
            icon={BookOpenCheck}
            accent="sky"
          />
          <StatCard
            label={t("stats.quizzes")}
            value={standing?.quizzesPassed ?? "–"}
            icon={ListChecks}
            accent="amber"
          />
          <StatCard
            label={t("stats.courses")}
            value={standing?.coursesCompleted ?? "–"}
            icon={CheckCircle2}
            accent="lime"
          />
          <StatCard
            label={t("stats.certificates")}
            value={certificates?.certificates.length ?? "–"}
            icon={FileBadge}
            accent="violet"
          />
        </div>

        <WeeklyActivity />

        <div className={cn("grid gap-6", current && "lg:grid-cols-2")}>
          {current && (
            <Section title={t("alsoInProgress")} href="/dashboard/my-courses" link={t("myCourses")}>
              {others.length === 0 ? (
                <p className="text-foreground-muted border-border rounded-lg border border-dashed px-4 py-8 text-center text-sm">
                  {t("justOne")}
                </p>
              ) : (
                <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-lg border">
                  {others.slice(0, 4).map((enrollment) => (
                    <ProgressRow key={enrollment.id} enrollment={enrollment} />
                  ))}
                </ul>
              )}
            </Section>
          )}
          <Upcoming />
        </div>

        {recommended.length > 0 && (
          <Section title={t("recommended")} href="/dashboard/courses" link={t("allCourses")}>
            <ul className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-4">
              {recommended.map((course) => (
                <li key={course.id}>
                  <CourseCard course={course} enrolled={false} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title={t("recentAttempts")} href="/dashboard/quizzes" link={t("quizLibrary")}>
          {attemptList.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              accent="amber"
              title={t("noAttempts")}
              hint={t("noAttemptsHint")}
              action={
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard/quizzes">{t("browseQuizzes")}</Link>
                </Button>
              }
            />
          ) : (
            <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-lg border">
              {attemptList.slice(0, RECENT_ATTEMPTS).map((attempt) => (
                <AttemptRow key={attempt.id} attempt={attempt} />
              ))}
            </ul>
          )}
        </Section>
      </div>

      {/* The rail stays in view while the main column scrolls (the shell scrolls <main>; its padding already sets the gap). */}
      <aside className="space-y-6 xl:sticky xl:top-0 xl:self-start">
        <Leaderboard />
        <RecentBadges />
      </aside>
    </div>
  );
}

const Section = ({
  title,
  href,
  link,
  children,
}: {
  title: string;
  href: string;
  link: string;
  children: React.ReactNode;
}) => (
  <section className="space-y-3">
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-foreground text-lg font-semibold">{title}</h2>
      <Button asChild size="sm" variant="ghost">
        <Link href={href}>
          {link} <ArrowRight className="size-4" />
        </Link>
      </Button>
    </div>
    {children}
  </section>
);

/**
 * The most recent in-progress course, with the next unfinished lesson. The
 * tree gives title, cover and lesson order; the progress snapshot says which
 * lessons are done.
 */
const ContinueHero = ({ enrollment }: { enrollment: Enrollment }) => {
  const t = useTranslations("learnerHome");
  const { data: tree } = useCourseTree(enrollment.courseId);
  const { data: progress } = useCourseProgress(enrollment.courseId, true);
  const percent = progress?.percentComplete ?? 0;

  const nextLesson = useMemo(() => {
    if (!tree) return undefined;
    const done = new Set((progress?.modules ?? []).flatMap((m) => m.completedLessonIds));
    return tree.modules
      .flatMap((m) => [...m.lessons].sort((a, b) => a.position - b.position))
      .find((lesson) => !done.has(lesson.id));
  }, [tree, progress]);

  const title = tree?.course.title ?? t("yourCourse");
  const href = `/dashboard/courses/${enrollment.courseId}`;

  return (
    <section
      aria-label={t("continue")}
      className="border-border bg-primary-soft relative overflow-hidden rounded-lg border p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <CatalogueThumbnail
          id={enrollment.courseId}
          title={title}
          imageUrl={tree?.course.imageUrl}
          className="w-full shrink-0 rounded-md sm:w-44"
        />
        <div className="min-w-0 flex-1">
          <p className="text-primary-soft-foreground text-xs font-semibold tracking-[0.06em] uppercase">
            {t("continue")}
          </p>
          <h2 className="font-display text-foreground mt-1 line-clamp-2 text-2xl leading-tight font-semibold">
            {title}
          </h2>
          <p className="text-foreground-muted mt-1 truncate text-sm">
            {nextLesson ? (
              <>
                {t.rich("next", {
                  lesson: nextLesson.title,
                  b: (chunks) => <span className="text-foreground font-medium">{chunks}</span>,
                })}
              </>
            ) : enrollment.grantedByOrgId ? (
              t("assigned")
            ) : (
              t("pickUp")
            )}
          </p>
          <Button asChild className="mt-4">
            <Link href={href}>
              <Play className="size-4" />
              {t("resume")}
            </Link>
          </Button>
        </div>
        <ProgressRing
          value={percent}
          size={96}
          accent="lime"
          label={t("percentComplete", { percent })}
          showValue
          className="hidden shrink-0 sm:block"
        />
      </div>
    </section>
  );
};

const ProgressRow = ({ enrollment }: { enrollment: Enrollment }) => {
  const t = useTranslations("learnerHome");
  const format = useFormatter();
  const { data: tree } = useCourseTree(enrollment.courseId);
  const { data: progress } = useCourseProgress(enrollment.courseId, true);
  const percent = progress?.percentComplete ?? 0;
  const title = tree?.course.title ?? t("untitled");

  return (
    <li>
      <Link
        href={`/dashboard/courses/${enrollment.courseId}`}
        className="hover:bg-muted/60 flex items-center gap-3 px-4 py-3 transition-colors"
      >
        <CatalogueThumbnail
          id={enrollment.courseId}
          title={title}
          imageUrl={tree?.course.imageUrl}
          className="w-14 shrink-0 rounded-sm"
        />
        <div className="min-w-0 flex-1">
          <p className="text-foreground truncate text-sm font-medium">{title}</p>
          <ProgressBar
            value={percent}
            size="sm"
            label={t("percentComplete", { percent })}
            className="mt-2"
          />
        </div>
        <span className="text-foreground-muted w-10 shrink-0 text-end text-xs tabular-nums">
          {format.number(percent / 100, { style: "percent" })}
        </span>
      </Link>
    </li>
  );
};

/** Open competitions by closing date, soonest first. Deadlines and live sessions arrive when those exist. */
const Upcoming = () => {
  const t = useTranslations("learnerHome");
  const format = useFormatter();
  // Live and soonest-ending first, from the API (one page of 20 sorted
  // client-side missed deadlines on later pages).
  const { data } = useDiscoverCompetitions({ status: "live", sort: "endingSoon", pageSize: 8 });
  const closing = useMemo(
    () => (data?.competitions ?? []).filter((c) => c.endsAt).slice(0, 4),
    [data],
  );

  return (
    <Section title={t("upcoming")} href="/dashboard/competitions" link={t("competitions")}>
      {closing.length === 0 ? (
        <p className="text-foreground-muted border-border rounded-lg border border-dashed px-4 py-8 text-center text-sm">
          {t("noDeadlines")}
        </p>
      ) : (
        <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-lg border">
          {closing.map((competition) => (
            <li key={competition.id}>
              <Link
                href={`/dashboard/competitions/${competition.id}`}
                className="hover:bg-muted/60 flex items-center gap-3 px-4 py-3 transition-colors"
              >
                <span className="bg-rose-soft text-rose-soft-foreground grid size-10 shrink-0 place-items-center rounded-md">
                  <Trophy aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-foreground block truncate text-sm font-medium">
                    {competition.title}
                  </span>
                  <span className="text-foreground-muted flex items-center gap-1 text-xs">
                    <CalendarClock aria-hidden="true" className="size-3.5" />
                    {t("closes", {
                      date: format.dateTime(new Date(competition.endsAt!), {
                        day: "numeric",
                        month: "short",
                      }),
                    })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};

const Leaderboard = () => {
  const t = useTranslations("learnerHome");
  const format = useFormatter();
  const { data } = useLeaderboard(5);
  const players = data?.players ?? [];

  return (
    <section className="border-border bg-card rounded-lg border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-foreground font-semibold">{t("leaderboard")}</h2>
        <Link
          href="/dashboard/leaderboard"
          className="text-primary text-xs font-medium hover:underline"
        >
          {t("seeAll")}
        </Link>
      </div>
      {players.length === 0 ? (
        <p className="text-foreground-muted py-4 text-center text-sm">{t("noRankings")}</p>
      ) : (
        <ol className="space-y-1">
          {players.map((player) => (
            <li
              key={player.userId}
              className={cn(
                "flex items-center gap-3 rounded-md px-2 py-2",
                player.isYou && "bg-primary-soft",
              )}
            >
              <span className="text-foreground-subtle w-5 text-center font-mono text-xs">
                {format.number(player.rank)}
              </span>
              <UserAvatar name={player.displayName} size="sm" />
              <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
                {player.displayName}
                {player.isYou && (
                  <span className="text-foreground-muted font-normal"> {t("you")}</span>
                )}
              </span>
              <span className="text-foreground-muted font-mono text-xs tabular-nums">
                {format.number(player.xp)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

const RecentBadges = () => {
  const t = useTranslations("learnerHome");
  const { data } = useBadges();
  const earned = useMemo(
    () =>
      (data?.badges ?? [])
        .filter((b) => b.earnedAt)
        .sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!))
        .slice(0, 4),
    [data],
  );

  return (
    <section className="border-border bg-card rounded-lg border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-foreground font-semibold">{t("recentBadges")}</h2>
        <Link
          href="/dashboard/achievements"
          className="text-primary text-xs font-medium hover:underline"
        >
          {data ? t("allCount", { count: data.earned }) : t("all")}
        </Link>
      </div>
      {earned.length === 0 ? (
        <p className="text-foreground-muted py-4 text-center text-sm">{t("firstBadge")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {earned.map((badge) => (
            <li key={badge.id} title={badge.description} className="flex items-center gap-2">
              <BadgeArt badge={badge} earned size="sm" className="w-11 shrink-0" />
              <span className="text-foreground line-clamp-2 text-xs font-semibold">
                {badge.name}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/**
 * Where an attempt's quiz can be opened again. A course attempt goes back into
 * its course: a quiz placed only in courses is not found from the library.
 */
const attemptHref = (attempt: QuizAttempt): string => {
  if (attempt.contextKind === "standalone" || !attempt.courseId) {
    return `/dashboard/quizzes/${attempt.quizId}`;
  }
  const course = `/dashboard/courses/${attempt.courseId}`;
  if (attempt.contextKind === "courseTest") return `${course}/test`;
  if (attempt.contextKind === "moduleExercise") {
    return attempt.moduleId ? `${course}/modules/${attempt.moduleId}/exercise` : course;
  }
  return attempt.lessonId ? `${course}/lessons/${attempt.lessonId}` : course;
};

const AttemptRow = ({ attempt }: { attempt: QuizAttempt }) => {
  const t = useTranslations("learnerHome");
  const format = useFormatter();
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
      <Link
        href={attemptHref(attempt)}
        className="text-foreground min-w-0 flex-1 truncate hover:underline"
      >
        {/* Attempts carry a quiz id, not a title; the context is the useful thing to show anyway. */}
        {attempt.contextKind === "standalone"
          ? t("attempt.practice")
          : attempt.contextKind === "lesson"
            ? t("attempt.lesson")
            : attempt.contextKind === "courseTest"
              ? t("attempt.courseTest")
              : t("attempt.exercise")}
      </Link>
      <span className="text-foreground-muted shrink-0 text-xs">
        {format.dateTime(new Date(attempt.startedAt), { day: "numeric", month: "short" })}
      </span>
      {/* A pending attempt's score is only the auto-graded floor, so it shows a status instead. */}
      {attempt.status === "pendingReview" ? (
        <Badge appearance="outline" className="shrink-0">
          {t("attempt.marking")}
        </Badge>
      ) : attempt.status === "pendingAutoGrade" ? (
        <Badge appearance="outline" className="shrink-0">
          {t("attempt.testing")}
        </Badge>
      ) : (
        <Badge
          tone={attempt.passed ? "success" : "neutral"}
          appearance="soft"
          className="shrink-0 tabular-nums"
        >
          {format.number(attempt.scorePercent / 100, { style: "percent" })}
        </Badge>
      )}
    </li>
  );
};

/** Seven UTC days ending today, from the daily breakdown or, from an older API, the bare active days. */
const lastSevenDays = (daily: DailyActivity[] | undefined, active: string[]): DailyActivity[] => {
  if (daily && daily.length > 0) return daily.slice(-7);
  const activeSet = new Set(active);
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (6 - i)),
    );
    const day = date.toISOString().slice(0, 10);
    return { day, xp: activeSet.has(day) ? 1 : 0, lessons: 0, quizzes: 0, courses: 0 };
  });
};

/** XP earned per day over the last week, with the week's lesson and quiz counts. */
const WeeklyActivity = () => {
  const t = useTranslations("learnerHome.weekly");
  const format = useFormatter();
  const { data, isLoading } = useWeeklyActivity();
  const week = useMemo(() => lastSevenDays(data?.daily, data?.days ?? []), [data]);
  const hasBreakdown = !!data?.daily?.length;

  const totals = week.reduce(
    (sum, d) => ({
      xp: sum.xp + d.xp,
      lessons: sum.lessons + d.lessons,
      quizzes: sum.quizzes + d.quizzes,
      active: sum.active + (d.xp > 0 ? 1 : 0),
    }),
    { xp: 0, lessons: 0, quizzes: 0, active: 0 },
  );

  const bars = week.map((d) => ({
    label: format.dateTime(new Date(`${d.day}T00:00:00Z`), { weekday: "short", timeZone: "UTC" }),
    value: d.xp,
    inactive: d.xp === 0,
  }));

  return (
    <section
      aria-labelledby="weekly-activity"
      className="border-border bg-card rounded-lg border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="bg-primary-soft text-primary-soft-foreground grid size-10 shrink-0 place-items-center rounded-md">
            <Activity aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2 id="weekly-activity" className="font-display text-foreground text-lg font-semibold">
              {t("title")}
            </h2>
            <p className="text-foreground-muted text-sm">
              {hasBreakdown ? t("xpLede") : t("daysLede")}
            </p>
          </div>
        </div>
        {hasBreakdown && (
          <div className="text-end">
            <p className="font-display text-foreground text-2xl leading-none font-semibold tabular-nums">
              {format.number(totals.xp)}
            </p>
            <p className="text-foreground-muted mt-1 text-xs">{t("xpThisWeek")}</p>
          </div>
        )}
      </div>

      {isLoading ? (
        <Shimmer className="mt-5 h-44 rounded-md" />
      ) : totals.active === 0 ? (
        <p className="text-foreground-muted border-border mt-5 rounded-md border border-dashed px-4 py-12 text-center text-sm">
          {t("empty")}
        </p>
      ) : (
        <BarChart
          data={bars}
          highlightIndex={bars.length - 1}
          height={176}
          label={t("chartLabel")}
          formatValue={(v) => (hasBreakdown ? t("xp", { xp: v }) : t("active"))}
          className="mt-5"
        />
      )}

      <dl className="border-border mt-5 grid grid-cols-3 gap-4 border-t pt-4">
        {[
          { label: t("activeDays"), value: t("ofSeven", { days: totals.active }) },
          { label: t("lessons"), value: hasBreakdown ? format.number(totals.lessons) : "–" },
          { label: t("quizzes"), value: hasBreakdown ? format.number(totals.quizzes) : "–" },
        ].map((stat) => (
          <div key={stat.label}>
            <dt className="text-foreground-muted text-xs">{stat.label}</dt>
            <dd className="font-display text-foreground mt-1 text-lg font-semibold tabular-nums">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
