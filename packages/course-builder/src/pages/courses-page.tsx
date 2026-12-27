"use client";

import { Suspense, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";

import {
  Badge,
  CatalogueThumbnail,
  DataTable,
  ListToolbar,
  PageLayout,
  Skeleton,
  createColumns,
  listParam,
  useListParams,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "../components/export-button";
import { CourseStatusBadge } from "../components/course-status-badge";
import { CreateCourseDialog } from "../components/create-course-dialog";
import { DeleteCourseDialog } from "../components/unpublish-course";
import { useMyCourses, useMyOrgs, type Course, type CourseStatus } from "../hooks/catalog";

const PAGE_SIZE = 20;

const STATUSES = ["draft", "review", "published", "archived"] as const satisfies CourseStatus[];

export function CoursesPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="table" rows={5} columns={3} />}>
      <CourseList />
    </Suspense>
  );
}

const CourseList = () => {
  const t = useTranslations("courseBuilder.courses");
  const ts = useTranslations("courseBuilder.status");
  const statusOptions = STATUSES.map((value) => ({ label: ts(value), value }));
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
  const router = useRouter();
  const [deleting, setDeleting] = useState<Course | null>(null);

  const columns = useMemo(
    () =>
      createColumns<Course>({
        columns: [
          {
            id: "course",
            header: t("course"),
            cell: ({ row }) => {
              const course = row.original;
              return (
                <div className="flex min-w-0 items-center gap-3">
                  <CatalogueThumbnail
                    id={course.id}
                    title={course.title}
                    imageUrl={course.imageUrl}
                    className="w-16 shrink-0 rounded-sm"
                  />
                  <div className="min-w-0">
                    <p className="text-foreground truncate font-medium">{course.title}</p>
                    <p className="text-muted-foreground truncate font-mono text-xs">
                      {course.slug}
                    </p>
                    {course.orgId && (
                      <Badge className="mt-1" size="sm" appearance="soft" tone="primary">
                        {t("orgOnly", { org: orgNames.get(course.orgId) ?? t("organization") })}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            },
          },
          {
            id: "status",
            header: t("status"),
            cell: ({ row }) => <CourseStatusBadge status={row.original.status} />,
          },
          {
            id: "updated",
            header: t("updated"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {new Date(row.original.updatedAt).toLocaleDateString()}
              </span>
            ),
          },
        ] satisfies Column<Course>[],
        actions: (course) => [
          { label: t("open"), icon: ExternalLink, href: `/courses/${course.id}` },
          // Published ones are deleted (or unpublished) from the course itself.
          ...(course.status === "draft" || course.status === "review"
            ? [
                {
                  label: t("delete"),
                  icon: Trash2,
                  variant: "destructive" as const,
                  onClick: () => setDeleting(course),
                },
              ]
            : []),
        ],
        onRowClick: (row) => router.push(`/courses/${row.original.id}`),
      }),
    [orgNames, router, t],
  );

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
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
            label: t("status"),
            options: statusOptions,
            value: params.status,
            onChange: (value) => set({ status: value as CourseStatus[] }),
          },
        ]}
        onClearAll={reset}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={3} />
      ) : (
        <DataTable
          columns={columns}
          data={courses}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={(next) => set({ page: next })}
          showPageSizeChange={false}
          empty={{
            title: status ? t("noMatch") : t("empty"),
            description: status ? t("noMatchHint") : t("emptyHint"),
          }}
        />
      )}

      {deleting && (
        <DeleteCourseDialog
          course={deleting}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </PageLayout>
  );
};
