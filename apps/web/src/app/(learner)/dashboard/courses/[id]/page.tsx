"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  BookOpen,
  CalendarDays,
  Coins,
  CreditCard,
  FileQuestion,
  Layers,
  Play,
  Sparkles,
} from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";

import {
  Button,
  CatalogueCover,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Price,
  Skeleton,
  SteppedProgress,
  TabList,
  TabPanel,
  parsePrices,
  pricingFromPrices,
  toast,
  useFormatMoney,
} from "@datarango/ui";

import { BuyTokensDialog } from "@/components/buy-tokens-dialog";
import { CourseCard } from "@/components/learning/course-card";
import { CreatorCard, CreatorStrip, FavoriteButton } from "@/components/learning/creator";
import { Discussions } from "@/components/learning/discussions";
import { Overview, useResumeTarget } from "@/components/learning/overview";
import { Resources } from "@/components/learning/resources";
import { Syllabus } from "@/components/learning/syllabus";
import { useBuyCourse } from "@/hooks/creators";
import { useCoursePrice, useRedeemCourse, useWalletBalance } from "@/hooks/economy";
import {
  useCourseProgress,
  useCourseTree,
  useDiscoverCourses,
  useEnroll,
  useMyEnrollments,
  type CourseTree,
  type ProgressSnapshot,
} from "@/hooks/learning";

/** Course detail (§7.5) and, once enrolled, its home (§7.4 rail). */
export default function CourseDetailPage() {
  const t = useTranslations("course");
  const format = useFormatter();
  const courseId = useParams().id as string;
  const initialTab = useSearchParams().get("tab") ?? "overview";
  const [tab, setTab] = useState(initialTab);
  const { data: tree, isLoading } = useCourseTree(courseId);
  const { data: enrollments } = useMyEnrollments();
  const isEnrolled = (enrollments?.enrollments ?? []).some((e) => e.courseId === courseId);
  const { data: progress } = useCourseProgress(courseId, isEnrolled);

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!tree) {
    return (
      <EmptyState
        icon={BookOpen}
        title={t("notFound")}
        hint={t("notFoundHint")}
        action={
          <Button asChild variant="outline">
            <Link href="/dashboard/courses">{t("back")}</Link>
          </Button>
        }
      />
    );
  }

  const lessonCount = tree.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const exerciseCount = tree.modules.filter((m) => m.exerciseId).length;
  const meta = [
    { icon: Layers, label: t("modules", { count: tree.modules.length }) },
    { icon: Play, label: t("lessons", { count: lessonCount }) },
    ...(exerciseCount > 0
      ? [
          {
            icon: FileQuestion,
            label: t("exercises", { count: exerciseCount }),
          },
        ]
      : []),
    {
      icon: CalendarDays,
      label: t("updated", {
        date: format.dateTime(new Date(tree.course.updatedAt), { dateStyle: "medium" }),
      }),
    },
  ];

  return (
    <div className="space-y-8">
      <header>
        <CatalogueCover
          id={courseId}
          title={tree.course.title}
          imageUrl={tree.course.imageUrl}
          iconTile
        />
        <div className="max-w-3xl">
          <h1 className="font-display text-foreground text-3xl leading-tight font-semibold tracking-tight">
            {tree.course.title}
          </h1>
          {tree.course.summary && (
            <p className="text-foreground-muted mt-2 text-base">{tree.course.summary}</p>
          )}
          <ul className="text-foreground-muted mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {meta.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-1.5">
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </li>
            ))}
            <li>
              <FavoriteButton courseId={courseId} />
            </li>
          </ul>
          <CreatorStrip creatorId={tree.course.creatorId} />
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <TabList
            activeTab={tab}
            onTabChange={setTab}
            tabs={[
              { value: "overview", label: t("tabs.overview") },
              { value: "curriculum", label: t("tabs.curriculum") },
              { value: "resources", label: t("tabs.resources") },
              { value: "discussion", label: t("tabs.discussion") },
            ]}
          />
          <TabPanel selected={tab} value="overview" className="pt-5" animated={false}>
            <Overview tree={tree} />
          </TabPanel>
          <TabPanel selected={tab} value="curriculum" className="pt-5" animated={false}>
            <Syllabus
              courseId={courseId}
              isEnrolled={isEnrolled}
              lessonCount={lessonCount}
              progress={progress}
              tree={tree}
            />
          </TabPanel>
          <TabPanel selected={tab} value="resources" className="pt-5" animated={false}>
            <Resources />
          </TabPanel>
          <TabPanel selected={tab} value="discussion" className="pt-5" animated={false}>
            <Discussions courseId={courseId} />
          </TabPanel>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          {isEnrolled ? (
            <StudyCard courseId={courseId} tree={tree} progress={progress} />
          ) : (
            <PurchaseCard courseId={courseId} tree={tree} />
          )}
          <CreatorCard creatorId={tree.course.creatorId} />
        </aside>
      </div>

      <RelatedCourses courseId={courseId} />
    </div>
  );
}

/** Encouragement by progress band: the first band whose ceiling the percent is under. */
const STUDY_MESSAGES = [
  { below: 1, key: "ready" },
  { below: 25, key: "start" },
  { below: 50, key: "rhythm" },
  { below: 75, key: "halfway" },
  { below: 100, key: "nearly" },
] as const;

/** Enrolled rail (§7.4): stepped progress, an encouraging line and Continue. */
const StudyCard = ({
  courseId,
  tree,
  progress,
}: {
  courseId: string;
  tree: CourseTree;
  progress: ProgressSnapshot | undefined;
}) => {
  const t = useTranslations("course.study");
  const resume = useResumeTarget(courseId, tree, progress);
  const percent = progress?.percentComplete ?? 0;
  const done = progress?.completed ?? false;
  const message = done
    ? t("done")
    : t(`messages.${(STUDY_MESSAGES.find((m) => percent < m.below) ?? STUDY_MESSAGES[0]).key}`);

  return (
    <section className="border-border bg-card space-y-4 rounded-lg border p-5">
      <h2 className="font-display text-foreground font-semibold">{t("title")}</h2>
      <SteppedProgress value={done ? 100 : percent} label={t("percentComplete", { percent })} />
      <p className="text-foreground-muted text-sm">{message}</p>
      {resume && (
        <div className="bg-muted/60 rounded-md p-3">
          <p className="text-foreground-subtle text-xs font-medium tracking-[0.06em] uppercase">
            {done ? t("revisit") : percent > 0 ? t("upNext") : t("startWith")}
          </p>
          <p className="text-foreground mt-0.5 truncate text-sm font-medium">{resume.title}</p>
        </div>
      )}
      <div className="flex flex-col gap-2">
        {resume && (
          <Button asChild size="lg">
            <Link href={resume.href}>
              <Play className="size-4" />
              {done
                ? t("review")
                : resume.kind === "exercise"
                  ? t("takeExercise")
                  : percent > 0
                    ? t("continue")
                    : t("start")}
            </Link>
          </Button>
        )}
        {done && (
          <Button asChild variant="outline">
            <Link href="/dashboard/certificates">{t("viewCertificate")}</Link>
          </Button>
        )}
      </div>
    </section>
  );
};

/**
 * Not-enrolled rail (§6.4). Free → enrol. Paid → buy with cash or unlock with
 * tokens; both are confirmed first because both spend something, and either
 * one enrolls the learner.
 */
const PurchaseCard = ({ courseId, tree }: { courseId: string; tree: CourseTree }) => {
  const t = useTranslations("course.purchase");
  const prices = parsePrices(tree.course.pricesJson);
  const pricing = prices ? pricingFromPrices(prices) : null;
  const { data: tokenPrice } = useCoursePrice(courseId);
  const tokens = tokenPrice?.price?.enabled ? tokenPrice.price.tokenPrice : undefined;
  const cash =
    tokenPrice?.price?.enabled && tokenPrice.price.amountMinor && tokenPrice.price.currency
      ? { amountMinor: tokenPrice.price.amountMinor, currency: tokenPrice.price.currency }
      : null;
  const enroll = useEnroll(courseId);

  // Free wins over a token price: the server enrols a free course without an entitlement.
  const isFree = pricing?.kind === "free";
  const lessonCount = tree.modules.reduce((sum, m) => sum + m.lessons.length, 0);

  return (
    <section className="border-border bg-card space-y-4 rounded-lg border p-5 shadow-sm">
      {pricing ? (
        <Price
          size="detail"
          pricing={pricing.kind === "paid" ? { ...pricing, tokenPrice: tokens } : pricing}
        />
      ) : tokens !== undefined ? (
        <p className="font-display text-foreground flex items-center gap-2 text-3xl font-semibold">
          <Coins aria-hidden="true" className="text-amber-soft-foreground size-7" />
          {t("tokens", { tokens })}
        </p>
      ) : null}

      {isFree ? (
        <Button
          size="lg"
          className="w-full"
          disabled={enroll.isPending}
          onClick={() => enroll.mutate()}
        >
          {enroll.isPending ? t("enrolling") : t("startFree")}
        </Button>
      ) : cash || tokens !== undefined ? (
        <div className="space-y-2">
          {cash && <BuyWithCash courseId={courseId} title={tree.course.title} {...cash} />}
          {tokens !== undefined && (
            <UnlockWithTokens
              courseId={courseId}
              title={tree.course.title}
              tokens={tokens}
              secondary={!!cash}
            />
          )}
        </div>
      ) : (
        <p className="text-foreground-muted bg-muted/60 rounded-md p-3 text-sm">{t("notOnSale")}</p>
      )}

      <ul className="text-foreground-muted border-border space-y-2 border-t pt-4 text-sm">
        <li className="flex items-center gap-2">
          <Layers aria-hidden="true" className="size-4" />
          {t("contents", { modules: tree.modules.length, lessons: lessonCount })}
        </li>
        <li className="flex items-center gap-2">
          <Sparkles aria-hidden="true" className="size-4" />
          {t("certificate")}
        </li>
      </ul>
    </section>
  );
};

/** Buy with cash: charged through the payment provider, then enrolled straight away. */
const BuyWithCash = ({
  courseId,
  title,
  amountMinor,
  currency,
}: {
  courseId: string;
  title: string;
  amountMinor: number;
  currency: string;
}) => {
  const t = useTranslations("course.purchase");
  const formatMoney = useFormatMoney();
  const [open, setOpen] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const buy = useBuyCourse(courseId);
  const price = formatMoney(amountMinor, currency);

  return (
    <>
      <Button size="lg" className="w-full" onClick={() => setOpen(true)}>
        <CreditCard className="size-4" />
        {t("buyFor", { price })}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("buyTitle", { title })}</DialogTitle>
            <DialogDescription>{t("buyBody", { price })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("cancel")}</Button>
            </DialogClose>
            <Button
              disabled={buy.isPending || redirecting}
              onClick={() =>
                buy.mutate(
                  { courseId, forOrganization: false },
                  {
                    onSuccess: (result) => {
                      if (result.checkoutUrl) {
                        setRedirecting(true);
                        window.location.assign(result.checkoutUrl);
                        return;
                      }
                      toast.success(t("purchased"));
                      setOpen(false);
                    },
                  },
                )
              }
            >
              {redirecting ? t("redirecting") : buy.isPending ? t("paying") : t("pay", { price })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const UnlockWithTokens = ({
  courseId,
  title,
  tokens,
  secondary,
}: {
  courseId: string;
  title: string;
  tokens: number;
  secondary?: boolean;
}) => {
  const t = useTranslations("course.purchase");
  const [open, setOpen] = useState(false);
  const { data: wallet } = useWalletBalance();
  const redeem = useRedeemCourse();
  const balance = wallet?.balance ?? 0;
  const short = balance < tokens;

  return (
    <>
      <Button
        size="lg"
        variant={secondary ? "outline" : "default"}
        className="w-full"
        onClick={() => setOpen(true)}
        disabled={!wallet}
      >
        <Coins className="size-4" />
        {secondary ? t("orPayTokens", { tokens }) : t("unlockFor", { tokens })}
      </Button>
      {wallet && short && (
        <div className="space-y-2">
          <p className="text-foreground-muted text-xs">{t("short", { balance })}</p>
          <BuyTokensDialog variant="outline" />
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("unlockTitle", { title })}</DialogTitle>
            <DialogDescription>
              {short
                ? t("unlockShort", { tokens, balance })
                : t("unlockBody", { tokens, balance, left: balance - tokens })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("cancel")}</Button>
            </DialogClose>
            <Button
              disabled={short || redeem.isPending}
              onClick={() => redeem.mutate({ courseId }, { onSuccess: () => setOpen(false) })}
            >
              {redeem.isPending ? t("unlocking") : t("unlock")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const RelatedCourses = ({ courseId }: { courseId: string }) => {
  const t = useTranslations("course");
  const { data } = useDiscoverCourses({ pageSize: 8 });
  const { data: enrollments } = useMyEnrollments();
  const enrolled = useMemo(
    () => new Set((enrollments?.enrollments ?? []).map((e) => e.courseId)),
    [enrollments],
  );
  const related = (data?.courses ?? []).filter((c) => c.id !== courseId).slice(0, 4);
  if (related.length === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="font-display text-foreground text-xl font-semibold">{t("more")}</h2>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {related.map((course) => (
          <li key={course.id}>
            <CourseCard course={course} enrolled={enrolled.has(course.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
};
