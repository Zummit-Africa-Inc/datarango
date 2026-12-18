"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  Badge,
  CatalogueThumbnail,
  ListToolbar,
  PageLayout,
  Pagination,
  Skeleton,
  listParam,
  useListParams,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { CourseStatusBadge } from "@/components/course-status-badge";
import { CreateCourseDialog } from "@/components/create-course-dialog";
import { useMyCourses, useMyOrgs, type CourseStatus } from "@/hooks/catalog";

const PAGE_SIZE = 20;

const STATUSES = ["draft", "review", "published", "archived"] as const satisfies CourseStatus[];

const STATUS_OPTIONS = [
  { label: "Draft", value: "draft" },
  { label: "In review", value: "review" },
  { label: "Published", value: "published" },
  { label: "Archived", value: "archived" },
];

export default function CoursesPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="table" rows={5} columns={3} />}>
      <CourseList />
    </Suspense>
  );
}

const CourseList = () => {
  const { params, set, reset } = useListParams({
    status: listParam.manyOf(STATUSES),
    page: listParam.number(1),
  });
  // The API filters on one status at a time, so the filter is single-select.
  const status = params.status[0];
  const page = params.page;

  const { data, isLoading } = useMyCourses({
    status,
    page,
    pageSize: PAGE_SIZE,
  });

  const courses = data?.courses ?? [];
  const total = data?.total ?? 0;

  // The console's "Create in Studio" opens the dialog with its org chosen.
  const search = useSearchParams();
  const { data: orgs } = useMyOrgs();
  const orgNames = useMemo(() => new Map((orgs ?? []).map((o) => [o.id, o.name])), [orgs]);

  return (
    <PageLayout
      title="Courses"
      subtitle="Everything you're authoring."
      actions={[
        <ExportButton
          key="export"
          path="/learning/catalog/courses"
          params={{ status }}
          name="courses"
          disabled={!total}
        />,
        <CreateCourseDialog
          key="create"
          defaultOpen={search.get("new") === "1"}
          defaultOrgId={search.get("org") ?? undefined}
        />,
      ]}
    >
      <ListToolbar
        filters={[
          {
            key: "status",
            label: "Status",
            options: STATUS_OPTIONS,
            value: params.status,
            onChange: (value) => set({ status: value as CourseStatus[] }),
          },
        ]}
        onClearAll={reset}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={3} />
      ) : courses.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <p className="font-heading text-ink text-lg">
            {status ? "No courses match these filters" : "No courses yet"}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            {status
              ? "Try a different filter."
              : "Create your first course to start building modules and lessons."}
          </p>
        </div>
      ) : (
        <div className="border-hairline bg-card overflow-hidden rounded-xs border">
          <div className="border-hairline text-muted-foreground grid grid-cols-[1fr_auto_auto] gap-4 border-b px-4 py-2 text-xs font-medium uppercase">
            <span>Course</span>
            <span>Status</span>
            <span className="text-right">Updated</span>
          </div>
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="border-hairline hover:bg-muted/50 grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b px-4 py-3 text-sm transition-colors last:border-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CatalogueThumbnail
                  id={course.id}
                  title={course.title}
                  imageUrl={course.imageUrl}
                  className="w-16 shrink-0 rounded-sm"
                />
                <div className="min-w-0">
                  <p className="text-foreground truncate font-medium">{course.title}</p>
                  <p className="text-foreground-muted truncate font-mono text-xs">{course.slug}</p>
                  {course.orgId && (
                    <Badge className="mt-1" size="sm" appearance="soft" tone="primary">
                      {orgNames.get(course.orgId) ?? "Organization"} only
                    </Badge>
                  )}
                </div>
              </div>
              <CourseStatusBadge status={course.status} />
              <span className="text-muted-foreground text-right text-xs">
                {new Date(course.updatedAt).toLocaleDateString()}
              </span>
            </Link>
          ))}
        </div>
      )}

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        noun="course"
        onPageChange={(next) => set({ page: next })}
      />
    </PageLayout>
  );
};
