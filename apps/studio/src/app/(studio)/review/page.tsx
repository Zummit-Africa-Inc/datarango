"use client";

import { CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";

import {
  useMyCourses,
  useWithdrawFromReview,
  type Course,
} from "@datarango/course-builder/hooks/catalog";
import {
  Button,
  ConfirmDestructive,
  DataTable,
  Loader,
  PageLayout,
  Skeleton,
  TabList,
  TabPanel,
  createColumns,
  listParam,
  useListParams,
  type Column,
} from "@datarango/ui";
import { CourseStatusBadge } from "@datarango/course-builder/components/course-status-badge";
import { useInbox } from "@datarango/realtime";

const PAGE_SIZE = 100;
const REVIEW_STATUSES = [
  { label: "Waiting on a Reviewer", value: "review", icon: Clock },
  { label: "Needs Changes", value: "rejected", icon: RotateCcw },
  { label: "Published", value: "published", icon: CheckCircle2 },
] as const;

type ReviewTab = (typeof REVIEW_STATUSES)[number]["value"];

export default function ReviewStatusPage() {
  return (
    <Suspense fallback={<Loader />}>
      <ReviewStatus />
    </Suspense>
  );
}

const ReviewStatus = () => {
  // One unpaged read rather than three filtered ones: this page is about the
  // handful of courses currently moving through review, and a creator with more
  // than a hundred of those has a different problem.
  const { data, isLoading } = useMyCourses({ pageSize: PAGE_SIZE });
  const courses = useMemo(() => data?.courses ?? [], [data]);
  // The open tab lives in the URL (?tab=), so a link or a reload lands on it.
  const { params, set } = useListParams({
    tab: listParam.oneOf(
      REVIEW_STATUSES.map((s) => s.value),
      "review",
    ),
  });
  const tab = params.tab as ReviewTab;

  // The creator's own inbox — the only place a rejection reason exists.
  const { items: inboxEntries } = useInbox();

  const inReview = courses.filter((c) => c.status === "review");
  const published = courses.filter((c) => c.status === "published");
  const drafts = courses.filter((c) => c.status === "draft");

  /**
   * Rejection reasons, joined from the creator's own notification inbox.
   *
   * A rejected course goes back to `draft` and the status carries no memory of
   * why — the reason rides on `dr.catalog.course.rejected`, which the platform
   * turns into an in-app notification. So the inbox is where the answer is, and
   * without it this page could show that a course came back but never what to
   * fix, which is the version of this feature that makes creators give up.
   *
   * Keyed by course, newest first, so a resubmitted-and-rejected-again course
   * shows the current reason rather than the first one.
   */
  const rejections = useMemo(() => {
    const byCourse = new Map<string, { reason: string; at: string }>();
    for (const entry of inboxEntries) {
      if (entry.template !== "course-rejected") continue;
      const courseId = entry.payload.courseId;
      const reason = entry.payload.reason;
      if (typeof courseId !== "string" || typeof reason !== "string") continue;
      const existing = byCourse.get(courseId);
      if (!existing || existing.at < entry.createdAt) {
        byCourse.set(courseId, { reason, at: entry.createdAt });
      }
    }
    return byCourse;
  }, [inboxEntries]);

  return (
    <PageLayout
      title="Review Status"
      subtitle="Where your courses stand with the platform review team."
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={3} />
      ) : courses.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-display text-foreground text-lg">Nothing to review yet</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            Build a course, give every module an exercise, and submit it. A reviewer publishes it —
            that is the only way a course reaches learners.
          </p>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/courses">Go to courses</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <TabList
            activeTab={tab}
            onTabChange={(t) => set({ tab: t as ReviewTab })}
            tabs={[...REVIEW_STATUSES]}
          />
          <TabPanel selected={tab} value="review" animated={false}>
            <Section
              title="Waiting on a reviewer"
              icon={Clock}
              empty="Nothing submitted right now."
              courses={inReview}
              renderAction={(course) => <WithdrawButton course={course} />}
            />
          </TabPanel>
          <TabPanel selected={tab} value="rejected" animated={false}>
            <Section
              title="Needs changes"
              icon={RotateCcw}
              empty="No course has come back to you."
              // A rejected course is a draft again, so it is drafts-with-a-reason
              // that belong here — not a status of their own.
              courses={drafts.filter((c) => rejections.has(c.id))}
              renderDetail={(course) => {
                const rejection = rejections.get(course.id);
                return rejection ? (
                  <p className="text-muted-foreground mt-1 text-sm">
                    <span className="text-foreground font-medium">Reviewer:</span>{" "}
                    {rejection.reason}
                  </p>
                ) : null;
              }}
            />
          </TabPanel>
          <TabPanel selected={tab} value="published" animated={false}>
            <Section
              title="Published"
              icon={CheckCircle2}
              empty="Nothing published yet."
              courses={published}
            />
          </TabPanel>
        </div>
      )}
    </PageLayout>
  );
};

const Section = ({
  title,
  icon: Icon,
  empty,
  courses,
  renderAction,
  renderDetail,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  empty: string;
  courses: Course[];
  renderAction?: (course: Course) => React.ReactNode;
  renderDetail?: (course: Course) => React.ReactNode;
}) => (
  <section>
    <h2 className="text-foreground font-display mb-2 flex items-center gap-2 text-sm">
      <Icon className="text-muted-foreground size-4" />
      {title}
      <span className="text-muted-foreground font-sans text-xs">({courses.length})</span>
    </h2>

    <DataTable
      columns={createColumns<Course>({
        columns: [
          {
            id: "course",
            header: "Course",
            cell: ({ row }) => (
              <div className="min-w-0">
                <Link
                  href={`/courses/${row.original.id}`}
                  className="text-foreground hover:text-primary truncate text-sm font-medium transition-colors"
                >
                  {row.original.title}
                </Link>
                <p className="text-muted-foreground truncate font-mono text-xs">
                  {row.original.slug}
                </p>
                {renderDetail?.(row.original)}
              </div>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row }) => <CourseStatusBadge status={row.original.status} />,
          },
          ...(renderAction
            ? [
                {
                  id: "action",
                  header: "",
                  cell: ({ row }) => renderAction(row.original),
                } satisfies Column<Course>,
              ]
            : []),
        ] satisfies Column<Course>[],
      })}
      data={courses}
      total={courses.length}
      pageSize={Math.max(courses.length, 1)}
      onPageChange={() => undefined}
      showPageSizeChange={false}
      empty={{ title: empty }}
    />
  </section>
);

const WithdrawButton = ({ course }: { course: Course }) => {
  const withdraw = useWithdrawFromReview(course.id);
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDestructive
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" variant="outline" disabled={withdraw.isPending}>
          {withdraw.isPending ? "Withdrawing…" : "Withdraw"}
        </Button>
      }
      title={`Withdraw ${course.title} from review?`}
      description="It leaves the review queue and goes back to being a draft. To publish it, you'll need to submit it again."
      confirmLabel="Hold to withdraw"
      pending={withdraw.isPending}
      onConfirm={() => withdraw.mutate(undefined, { onSuccess: () => setOpen(false) })}
    />
  );
};
