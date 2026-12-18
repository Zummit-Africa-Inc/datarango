"use client";

import { useTranslations } from "next-intl";
import { BookOpen, ExternalLink, Eye, EyeOff, Pencil, Send, Undo2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermissionSomewhere, useUser } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  ListToolbar,
  PageLayout,
  Skeleton,
  UnpublishCourseDialog,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { Notice, Permission, useFormatRelative } from "@/components/console-ui";
import { studioUrl } from "@/lib/studio-url";
import {
  useOrgCourses,
  useOrgUnpublishCheck,
  useOrgUnpublishCourse,
  usePublishOrgCourse,
  useSetOrgCourseVisibility,
  useSubmitOrgCourse,
  type Course,
  type CourseStatus,
} from "@/hooks/learning";

/**
 * Courses this organization made for its own members. They're written in
 * Studio, publish without Datarango review, and only this org's members can
 * be assigned them.
 */
export default function OrgCoursesPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.courses");
  const tc = useTranslations("console.common");
  const canManage = usePermissionSomewhere("org.courses.manage");
  const user = useUser();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string[]>([]);
  const { data, isLoading } = useOrgCourses(canManage ? activeOrgId : null, {
    search,
    status: status.length === 1 ? (status[0] as CourseStatus) : undefined,
  });
  const courses = useMemo(
    () => (data?.courses ?? []).filter((c) => status.length === 0 || status.includes(c.status)),
    [data, status],
  );
  const paged = useClientPage(courses);
  const columns = useCourseColumns(activeOrgId, user?.id);

  if (!activeOrgId) {
    return (
      <PageLayout title={t("title")} subtitle={t("pickOrg")}>
        <Notice title={tc("noOrg")} body={tc("noOrgHint")} />
      </PageLayout>
    );
  }

  if (!canManage) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice
          title={t("cantManage")}
          body={t.rich("needs", { p: () => <Permission name="org.courses.manage" /> })}
        />
      </PageLayout>
    );
  }

  const create = studioUrl(`/courses?new=1&org=${activeOrgId}`);

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        <ExportButton
          key="export"
          path={`/learning/catalog/orgs/${activeOrgId}/courses`}
          params={{ search: search || undefined }}
          name="courses"
          disabled={!data?.courses.length}
        />,
        <Button key="new" asChild>
          <a href={create} target="_blank" rel="noreferrer">
            {t("create")}
            <ExternalLink className="size-3.5" />
          </a>
        </Button>,
      ]}
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "status",
            label: t("status"),
            options: [
              { value: "draft", label: t("statuses.draft") },
              { value: "published", label: t("statuses.published") },
              { value: "archived", label: t("statuses.archived") },
            ],
            value: status,
            multiple: true,
            onChange: setStatus,
          },
        ]}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={4} />
      ) : courses.length === 0 ? (
        <Notice
          icon={<BookOpen className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={search || status.length ? t("noMatch") : t("none")}
          body={search || status.length ? t("noMatchHint") : t("noneHint")}
          action={
            !search && !status.length ? (
              <Button asChild>
                <a href={create} target="_blank" rel="noreferrer">
                  {t("create")}
                </a>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <DataTable columns={columns.columns} data={paged.rows} {...paged.table} />
      )}
      {columns.dialog}

      <p className="text-muted-foreground text-xs">
        {t.rich("footer", {
          link: (chunks) => (
            <Link href="/assignments/new" className="text-ink underline underline-offset-2">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </PageLayout>
  );
}

/**
 * The course columns and their row actions. Each action only appears when the
 * row allows it: publishing and editing are the author's, the rest any manager's.
 */
const useCourseColumns = (orgId: string | null, userId: string | undefined) => {
  const t = useTranslations("console.courses");
  const formatRelative = useFormatRelative();
  const publish = usePublishOrgCourse(orgId ?? "");
  const visibility = useSetOrgCourseVisibility(orgId ?? "");
  const submit = useSubmitOrgCourse(orgId ?? "");
  const unpublish = useOrgUnpublishCourse(orgId ?? "");
  const [unpublishing, setUnpublishing] = useState<Course | null>(null);
  const check = useOrgUnpublishCheck(orgId ?? "", unpublishing?.id ?? "", !!unpublishing);

  const columns = useMemo(
    () =>
      createColumns<Course>({
        columns: [
          {
            id: "course",
            header: t("course"),
            cell: ({ row }) => (
              <div className="min-w-72">
                <p className="text-ink font-medium">{row.original.title}</p>
                {row.original.summary && (
                  <p className="text-muted-foreground mt-0.5 line-clamp-1 max-w-lg text-xs">
                    {row.original.summary}
                  </p>
                )}
              </div>
            ),
          },
          {
            id: "status",
            header: t("status"),
            cell: ({ row }) => {
              const course = row.original;
              return (
                <div className="flex flex-wrap gap-1">
                  <Badge
                    appearance={course.status === "archived" ? "outline" : "soft"}
                    tone={course.status === "published" ? "success" : "neutral"}
                  >
                    {t(`statuses.${course.status}`)}
                  </Badge>
                  <Badge appearance="outline" tone={course.isPublic ? "info" : "neutral"}>
                    {course.isPublic ? t("visibility.public") : t("visibility.private")}
                  </Badge>
                  {course.publicRequested && (
                    <Badge appearance="soft" tone="warning">
                      {t("visibility.pending")}
                    </Badge>
                  )}
                </div>
              );
            },
          },
          {
            id: "updated",
            header: t("updated"),
            cell: ({ row }) => (
              <span className="text-muted-foreground whitespace-nowrap">
                {formatRelative(row.original.updatedAt)}
              </span>
            ),
          },
        ] satisfies Column<Course>[],
        actionColumnHeader: "",
        actions: (course) => {
          const mine = course.creatorId === userId;
          return [
            {
              label: t("publish"),
              icon: Send,
              // Public courses are reviewed first; private ones publish straight away.
              hidden: !mine || course.status !== "draft" || !!course.isPublic || publish.isPending,
              onClick: () => publish.mutate({ courseId: course.id }),
            },
            {
              label: t("submitForReview"),
              icon: Send,
              hidden: !mine || course.status !== "draft" || !course.isPublic || submit.isPending,
              onClick: () => submit.mutate({ courseId: course.id }),
            },
            {
              label:
                course.isPublic || course.publicRequested
                  ? t("visibility.makePrivate")
                  : t("visibility.makePublic"),
              icon: course.isPublic || course.publicRequested ? EyeOff : Eye,
              hidden: visibility.isPending,
              onClick: () =>
                visibility.mutate({
                  courseId: course.id,
                  isPublic: !(course.isPublic || course.publicRequested),
                }),
            },
            {
              label: t("unpublish"),
              icon: Undo2,
              variant: "destructive",
              hidden: course.status !== "published",
              onClick: () => setUnpublishing(course),
            },
            {
              label: t("edit"),
              icon: Pencil,
              hidden: !mine,
              onClick: () =>
                window.open(studioUrl(`/courses/${course.id}`), "_blank", "noreferrer"),
            },
          ];
        },
      }),
    [t, formatRelative, userId, publish, submit, visibility],
  );

  const dialog = (
    <UnpublishCourseDialog
      open={!!unpublishing}
      onOpenChange={(open) => !open && setUnpublishing(null)}
      title={unpublishing?.title ?? ""}
      mode="organization"
      check={check.data}
      checking={check.isFetching}
      pending={unpublish.isPending}
      onConfirm={({ reason, force }) =>
        unpublishing &&
        unpublish.mutate(
          { courseId: unpublishing.id, reason: reason ?? "", force },
          { onSuccess: () => setUnpublishing(null) },
        )
      }
    />
  );

  return { columns, dialog };
};
