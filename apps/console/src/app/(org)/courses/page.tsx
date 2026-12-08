"use client";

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

import { Notice, Permission, formatRelative } from "@/components/console-ui";
import { studioUrl } from "@/lib/studio-url";
import {
  useOrgCourses,
  useOrgUnpublishCheck,
  useOrgUnpublishCourse,
  usePublishOrgCourse,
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
      <PageLayout title="Courses" subtitle="Pick an organization to see its courses.">
        <Notice title="No organization selected" body="Switch to an organization first." />
      </PageLayout>
    );
  }

  if (!canManage) {
    return (
      <PageLayout title="Courses" subtitle="Courses made for this organization's members.">
        <Notice
          title="You can't manage courses here"
          body={
            <>
              Creating and publishing the organization&apos;s courses needs{" "}
              <Permission name="org.courses.manage" />.
            </>
          }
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
      title="Courses"
      subtitle="Training made for your members only. It publishes straight to them, with no Datarango review."
      actions={[
        <Button key="new" asChild>
          <a href={create} target="_blank" rel="noreferrer">
            Create in Studio
            <ExternalLink className="size-3.5" />
          </a>
        </Button>,
      ]}
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search courses…" }}
        filters={[
          {
            key: "status",
            label: "Status",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "archived", label: "Archived" },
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
          title={search || status.length ? "No courses match" : "No courses yet"}
          body={
            search || status.length
              ? "Try a different search or clear the filter."
              : "Write your first course in Studio. Choose this organization as its owner, then publish it here or from Studio."
          }
          action={
            !search && !status.length ? (
              <Button asChild>
                <a href={create} target="_blank" rel="noreferrer">
                  Create in Studio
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
                <TableHead className="min-w-72">Course</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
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
        You see every published course plus your own drafts. Colleagues&apos; drafts stay with them
        until they publish. Published courses are assigned from{" "}
        <Link href="/assignments/new" className="text-ink underline underline-offset-2">
          Assignments
        </Link>
        .
      </p>
    </PageLayout>
  );
}

const CourseRow = ({ orgId, course, mine }: { orgId: string; course: Course; mine: boolean }) => {
  const publish = usePublishOrgCourse(orgId);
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
            Published
          </Badge>
        ) : course.status === "draft" ? (
          <Badge appearance="soft" tone="neutral">
            Draft
          </Badge>
        ) : (
          <Badge appearance="outline" tone="neutral">
            {course.status.charAt(0).toUpperCase() + course.status.slice(1)}
          </Badge>
        )}
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">
        {formatRelative(course.updatedAt)}
      </TableCell>
      <TableCell className="text-right whitespace-nowrap">
        <div className="flex justify-end gap-1">
          {mine && course.status === "draft" && (
            <Button
              size="sm"
              disabled={publish.isPending}
              onClick={() => publish.mutate({ courseId: course.id })}
            >
              {publish.isPending ? "Publishing…" : "Publish"}
            </Button>
          )}
          {course.status === "published" && (
            <Button size="sm" variant="ghost" onClick={() => setUnpublishing(true)}>
              Unpublish
            </Button>
          )}
          {mine && (
            <Button size="sm" variant="ghost" asChild>
              <a href={studioUrl(`/courses/${course.id}`)} target="_blank" rel="noreferrer">
                Edit in Studio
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
