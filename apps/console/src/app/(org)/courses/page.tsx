"use client";

import { useTranslations } from "next-intl";
import { BookOpen, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useActiveOrg, usePermissionSomewhere, useUser } from "@datarango/auth";
import {
  Badge,
  Button,
  ListToolbar,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  UnpublishCourseDialog,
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
  const courses = (data?.courses ?? []).filter(
    (c) => status.length === 0 || status.includes(c.status),
  );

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
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-72">{t("course")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("updated")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courses.map((course) => (
                <CourseRow
                  key={course.id}
                  orgId={activeOrgId}
                  course={course}
                  mine={course.creatorId === user?.id}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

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

const CourseRow = ({ orgId, course, mine }: { orgId: string; course: Course; mine: boolean }) => {
  const t = useTranslations("console.courses");
  const formatRelative = useFormatRelative();
  const publish = usePublishOrgCourse(orgId);
  const visibility = useSetOrgCourseVisibility(orgId);
  const [unpublishing, setUnpublishing] = useState(false);
  const check = useOrgUnpublishCheck(orgId, course.id, unpublishing);
  const unpublish = useOrgUnpublishCourse(orgId);
  return (
    <TableRow>
      <TableCell>
        <p className="text-ink font-medium">{course.title}</p>
        {course.summary && (
          <p className="text-muted-foreground mt-0.5 line-clamp-1 max-w-lg text-xs">
            {course.summary}
          </p>
        )}
      </TableCell>
      <TableCell>
        {course.status === "published" ? (
          <Badge appearance="soft" tone="success">
            {t("statuses.published")}
          </Badge>
        ) : course.status === "draft" ? (
          <Badge appearance="soft" tone="neutral">
            {t("statuses.draft")}
          </Badge>
        ) : (
          <Badge appearance="outline" tone="neutral">
            {t(`statuses.${course.status}`)}
          </Badge>
        )}{" "}
        <Badge appearance="outline" tone={course.isPublic ? "info" : "neutral"}>
          {course.isPublic ? t("visibility.public") : t("visibility.private")}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">
        {formatRelative(course.updatedAt)}
      </TableCell>
      <TableCell className="text-end whitespace-nowrap">
        <div className="flex justify-end gap-1">
          {mine && course.status === "draft" && (
            <Button
              size="sm"
              disabled={publish.isPending}
              onClick={() => publish.mutate({ courseId: course.id })}
            >
              {publish.isPending ? t("publishing") : t("publish")}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={visibility.isPending}
            title={
              course.isPublic ? t("visibility.makePrivateHint") : t("visibility.makePublicHint")
            }
            onClick={() => visibility.mutate({ courseId: course.id, isPublic: !course.isPublic })}
          >
            {course.isPublic ? t("visibility.makePrivate") : t("visibility.makePublic")}
          </Button>
          {course.status === "published" && (
            <Button size="sm" variant="ghost" onClick={() => setUnpublishing(true)}>
              {t("unpublish")}
            </Button>
          )}
          {mine && (
            <Button size="sm" variant="ghost" asChild>
              <a href={studioUrl(`/courses/${course.id}`)} target="_blank" rel="noreferrer">
                {t("edit")}
              </a>
            </Button>
          )}
        </div>
        <UnpublishCourseDialog
          open={unpublishing}
          onOpenChange={setUnpublishing}
          title={course.title}
          mode="organization"
          check={check.data}
          checking={check.isFetching}
          pending={unpublish.isPending}
          onConfirm={({ reason, force }) =>
            unpublish.mutate(
              { courseId: course.id, reason: reason ?? "", force },
              { onSuccess: () => setUnpublishing(false) },
            )
          }
        />
      </TableCell>
    </TableRow>
  );
};
