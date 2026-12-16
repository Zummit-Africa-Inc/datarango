"use client";

import { EyeOff, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { Button, UnpublishCourseDialog } from "@datarango/ui";

import { useUnpublishCheck, useUnpublishCourse, type Course } from "@/hooks/catalog";

/**
 * Unpublish a published course. The check runs when the dialog opens, so the
 * count of people part-way through is current; the server refuses while there
 * are any, whatever this page thinks.
 */
export const UnpublishCourseButton = ({ course }: { course: Course }) => {
  const [open, setOpen] = useState(false);
  const check = useUnpublishCheck(course.id, open);
  const unpublish = useUnpublishCourse(course.id);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <EyeOff className="size-4" />
        Unpublish
      </Button>
      <UnpublishCourseDialog
        open={open}
        onOpenChange={setOpen}
        title={course.title}
        mode="creator"
        check={check.data}
        checking={check.isFetching}
        pending={unpublish.isPending}
        onConfirm={() => unpublish.mutate({}, { onSuccess: () => setOpen(false) })}
      />
    </>
  );
};

/** Why a draft is a draft again, when someone other than its author took it down. */
export const TakenDownNotice = ({ course }: { course: Course }) => {
  if (course.status !== "draft" || !course.unpublishedAt) return null;
  if (course.unpublishedByRole !== "organization" && course.unpublishedByRole !== "staff") {
    return null;
  }
  const who = course.unpublishedByRole === "staff" ? "Datarango" : "Your organization";
  const when = new Date(course.unpublishedAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div
      role="status"
      className="border-warning/40 bg-warning-soft/50 flex gap-3 rounded-lg border px-4 py-3 text-sm"
    >
      <ShieldAlert className="text-warning mt-0.5 size-5 shrink-0" />
      <div>
        <p className="text-foreground font-medium">
          {who} unpublished this course on {when}
        </p>
        {course.unpublishReason && (
          <p className="text-foreground-muted mt-1 whitespace-pre-line">{course.unpublishReason}</p>
        )}
        <p className="text-foreground-muted mt-1">
          Fix what&apos;s needed, then{" "}
          {course.orgId ? "publish it to your organization" : "submit it for review"} again.
        </p>
      </div>
    </div>
  );
};
