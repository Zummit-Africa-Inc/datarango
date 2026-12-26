"use client";

import { BarChart3, BookOpen, LayoutDashboard, ListTree, Megaphone } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  asDifficulty,
  Badge,
  Button,
  DetailTabs,
  DifficultyBadge,
  PropertyList,
  Skeleton,
  UnpublishCourseDialog,
} from "@datarango/ui";

import { CourseOutline } from "@/components/course-content";
import {
  DetailPage,
  InfoCard,
  Muted,
  RecordHeader,
  RecordMedia,
  StatStrip,
  humanize,
} from "@/components/detail-ui";
import { Notice, formatDate } from "@/components/people-ui";
import { COURSE_TONE } from "@/components/person/person-tables";
import {
  COURSE_OWNER_LABEL,
  COURSE_STATUS_LABEL,
  useStaffCourse,
  useSubmitCourse,
} from "@/hooks/courses";
import { formatMoney } from "@/hooks/operations";
import { useCourseStats } from "@/hooks/person-detail";
import {
  useReviewCoursePrice,
  useStaffUnpublishCheck,
  useStaffUnpublishCourse,
} from "@/hooks/review";

/** One course: what it is, who owns it, and its outline. */
export default function CoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const canView = useStaffPermission("learning:courses:view");

  const { data } = useStaffCourse(canView ? courseId : "");

  return (
    <DetailPage parent={{ label: "Courses", href: "/courses" }} name={data?.course.title}>
      {canView ? (
        <CourseDetail courseId={courseId} />
      ) : (
        <Notice
          title="You can't see courses"
          body="This needs the learning:courses:view permission."
        />
      )}
    </DetailPage>
  );
}

const CourseDetail = ({ courseId }: { courseId: string }) => {
  const canManage = useStaffPermission("learning:courses:manage");
  const canSeeOrgs = useStaffPermission("orgs:organizations:view");
  const canSeeCreators = useStaffPermission("creator:courses:view");
  const { data, isLoading, error } = useStaffCourse(courseId);
  const submit = useSubmitCourse();
  const canTakeDown = useStaffPermission("creator:courses:approve");
  const [takingDown, setTakingDown] = useState(false);
  const check = useStaffUnpublishCheck(courseId, takingDown);
  const unpublish = useStaffUnpublishCourse();

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data)
    return <Notice title="Course not found" body={error?.message ?? "No course has that id."} />;

  const { course } = data;
  const ours = course.owner === "platform";
  const lessonCount = data.modules.reduce((n, m) => n + m.lessons.length, 0);
  const ownerHref =
    course.owner === "organisation"
      ? canSeeOrgs && course.orgId && `/organizations/${course.orgId}`
      : canSeeCreators && course.creatorId && `/creators/${course.creatorId}`;
  const owner = ownerHref ? (
    <Link href={ownerHref} className="hover:underline">
      {COURSE_OWNER_LABEL[course.owner]}
    </Link>
  ) : (
    COURSE_OWNER_LABEL[course.owner]
  );

  return (
    <div className="space-y-6">
      <RecordHeader
        media={<RecordMedia src={course.imageUrl} icon={BookOpen} />}
        title={course.title}
        subtitle={course.summary}
        badges={
          <>
            <Badge tone={COURSE_TONE[course.status]}>{COURSE_STATUS_LABEL[course.status]}</Badge>
            <Badge appearance="outline" tone="neutral">
              {COURSE_OWNER_LABEL[course.owner]}
            </Badge>
            {data.difficulty && <DifficultyBadge value={asDifficulty(data.difficulty)} />}
          </>
        }
        actions={
          ours &&
          canManage && (
            <>
              <Button asChild size="sm" variant="secondary">
                <Link href={`/courses/${course.id}/edit`}>Open in builder</Link>
              </Button>
              {course.status === "draft" && (
                <Button
                  size="sm"
                  disabled={submit.isPending || lessonCount === 0}
                  title={lessonCount === 0 ? "Add at least one lesson first" : undefined}
                  onClick={() => submit.mutate({ courseId: course.id })}
                >
                  Send for review
                </Button>
              )}
            </>
          )
        }
      />

      <UnpublishCourseDialog
        open={takingDown}
        onOpenChange={setTakingDown}
        title={course.title}
        mode="staff"
        check={check.data}
        checking={check.isFetching}
        pending={unpublish.isPending}
        onConfirm={({ reason }) =>
          unpublish.mutate(
            { courseId: course.id, reason: reason ?? "" },
            { onSuccess: () => setTakingDown(false) },
          )
        }
      />

      {!ours && (
        <p className="text-muted-foreground text-sm">
          This course belongs to {course.owner === "organisation" ? "an organization" : "a creator"}
          , who edits it in Studio. Staff can read it here but not change it.
        </p>
      )}

      <DetailTabs
        tabs={[
          {
            value: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            content: (
              <div className="grid gap-6 lg:grid-cols-3">
                <InfoCard title="About" className="lg:col-span-2">
                  <p className="text-muted-foreground text-sm whitespace-pre-line">
                    {data.overview ?? "No overview yet."}
                  </p>
                  <div className="mt-5 grid gap-5 md:grid-cols-2">
                    <Bullets
                      title="What learners get"
                      items={data.learningOutcomes}
                      empty="None listed."
                    />
                    <Bullets title="Before starting" items={data.prerequisites} empty="Nothing." />
                  </div>
                </InfoCard>
                <InfoCard title="Details" className="self-start">
                  <PropertyList
                    items={[
                      { label: "Owner", value: owner },
                      { label: "For", value: data.targetAudience },
                      {
                        label: "Level",
                        value: data.difficulty && humanize(data.difficulty),
                      },
                      { label: "Modules", value: data.modules.length },
                      { label: "Lessons", value: lessonCount },
                      { label: "Final test", value: data.finalTestId ? "Yes" : "No" },
                      { label: "Created", value: formatDate(course.createdAt) },
                      { label: "Last changed", value: formatDate(course.updatedAt) },
                    ]}
                  />
                </InfoCard>
              </div>
            ),
          },
          {
            value: "outline",
            label: "Outline",
            icon: ListTree,
            count: lessonCount,
            content: (
              <InfoCard
                title="Outline"
                icon={ListTree}
                description={`${data.modules.length} modules, ${lessonCount} lessons`}
              >
                <CourseOutline modules={data.modules} finalTestId={data.finalTestId} />
              </InfoCard>
            ),
          },
          {
            value: "numbers",
            label: "Learners and price",
            icon: BarChart3,
            content: <CourseNumbers courseId={course.id} />,
          },
          {
            value: "publishing",
            label: "Publishing",
            icon: Megaphone,
            content: (
              <InfoCard title="Publishing" icon={Megaphone}>
                <PropertyList
                  items={[
                    { label: "Status", value: COURSE_STATUS_LABEL[course.status] },
                    {
                      label: "Published",
                      value: course.publishedAt ? formatDate(course.publishedAt) : "Not yet",
                    },
                    ...(course.owner === "organisation"
                      ? [
                          {
                            label: "Open to everyone",
                            value: course.isPublic
                              ? "Yes"
                              : course.publicRequested
                                ? "Asked for"
                                : "No",
                          },
                        ]
                      : []),
                    ...(course.unpublishedAt
                      ? [
                          {
                            label: "Last unpublished",
                            value: `${formatDate(course.unpublishedAt)}${course.unpublishedByRole ? ` by ${course.unpublishedByRole}` : ""}`,
                          },
                          { label: "Why", value: course.unpublishReason },
                        ]
                      : []),
                    ...(course.orgDeletedAt
                      ? [
                          {
                            label: "Organization deleted",
                            value: formatDate(course.orgDeletedAt),
                          },
                        ]
                      : []),
                    {
                      label: "Web address",
                      value: <span className="mono-data text-xs">{course.slug}</span>,
                    },
                  ]}
                />
                {canTakeDown && course.status === "published" && (
                  <div className="mt-4">
                    <Button size="sm" variant="destructive" onClick={() => setTakingDown(true)}>
                      Force unpublish
                    </Button>
                  </div>
                )}
              </InfoCard>
            ),
          },
        ]}
      />
    </div>
  );
};

const Bullets = ({ title, items, empty }: { title: string; items: string[]; empty: string }) => (
  <div>
    <h3 className="text-foreground text-sm font-medium">{title}</h3>
    {items.length ? (
      <ul className="text-muted-foreground mt-1.5 list-disc space-y-1 pl-5 text-sm">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    ) : (
      <Muted>{empty}</Muted>
    )}
  </div>
);

/** Who takes the course, and what it costs to buy on its own. */
const CourseNumbers = ({ courseId }: { courseId: string }) => {
  const stats = useCourseStats(courseId);
  const price = useReviewCoursePrice(courseId);
  const s = stats.data;
  const p = price.data?.price;
  return (
    <>
      {stats.isLoading ? (
        <Skeleton skeleton="list" rows={2} />
      ) : s ? (
        <StatStrip
          stats={[
            { label: "Learners", value: s.enrolments.toLocaleString() },
            {
              label: "Completed",
              value: s.completed.toLocaleString(),
              hint: s.enrolments
                ? `${Math.round((s.completed / s.enrolments) * 100)}% of learners`
                : undefined,
            },
            { label: "Joined in 30 days", value: s.newLast30Days.toLocaleString() },
            { label: "Active in 30 days", value: s.activeLast30Days.toLocaleString() },
            {
              label: "Last joined",
              value: s.lastEnrolledAt ? formatDate(s.lastEnrolledAt) : "—",
            },
          ]}
        />
      ) : (
        <Muted>The learner numbers didn&apos;t load.</Muted>
      )}
      <InfoCard title="Price" description="What it costs to buy on its own, without a plan.">
        {price.isLoading ? (
          <Skeleton skeleton="list" rows={1} />
        ) : !price.data ? (
          <Muted>The price didn&apos;t load.</Muted>
        ) : p ? (
          <PropertyList
            items={[
              {
                label: "Money",
                value:
                  p.amountMinor !== null && p.currency
                    ? formatMoney(p.amountMinor, p.currency)
                    : "Not sold for money",
              },
              {
                label: "Tokens",
                value: p.tokenPrice > 0 ? p.tokenPrice.toLocaleString() : "Not sold for tokens",
              },
              { label: "On sale", value: p.enabled ? "Yes" : "No" },
            ]}
          />
        ) : (
          <Muted>No price set.</Muted>
        )}
      </InfoCard>
    </>
  );
};
