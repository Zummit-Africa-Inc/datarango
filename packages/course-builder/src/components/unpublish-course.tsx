"use client";

import { EyeOff, ShieldAlert, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { Button, ConfirmDestructive, UnpublishCourseDialog } from "@datarango/ui";

import {
  useCourseUsage,
  useDeleteCourse,
  useUnpublishCheck,
  useUnpublishCourse,
  type Course,
} from "../hooks/catalog";

/**
 * Unpublish a published course. The check runs when the dialog opens, so the
 * count of people part-way through is current; the server refuses while there
 * are any, whatever this page thinks.
 */
export const UnpublishCourseButton = ({ course }: { course: Course }) => {
  const t = useTranslations("courseBuilder.courseActions");
  const [open, setOpen] = useState(false);
  const check = useUnpublishCheck(course.id, open);
  const unpublish = useUnpublishCourse(course.id);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <EyeOff className="size-4" />
        {t("unpublish")}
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
  const t = useTranslations("courseBuilder.courseActions.takenDown");
  if (course.status !== "draft" || !course.unpublishedAt) return null;
  if (course.unpublishedByRole !== "organization" && course.unpublishedByRole !== "staff") {
    return null;
  }
  const who = course.unpublishedByRole === "staff" ? "staff" : "organization";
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
        <p className="text-foreground font-medium">{t("title", { who, when })}</p>
        {course.unpublishReason && (
          <p className="text-foreground-muted mt-1 whitespace-pre-line">{course.unpublishReason}</p>
        )}
        <p className="text-foreground-muted mt-1">{course.orgId ? t("fixOrg") : t("fixReview")}</p>
      </div>
    </div>
  );
};

/** Confirms a delete by holding the button. Says so when the course is waiting for review. */
export const DeleteCourseDialog = ({
  course,
  open,
  onOpenChange,
  onDeleted,
}: {
  course: Course;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) => {
  const t = useTranslations("courseBuilder.courseActions.delete");
  const remove = useDeleteCourse(course.id);

  return (
    <ConfirmDestructive
      open={open}
      onOpenChange={onOpenChange}
      title={t("title", { title: course.title })}
      description={course.status === "review" ? t("descriptionInReview") : t("description")}
      pending={remove.isPending}
      onConfirm={() =>
        remove.mutate(undefined, {
          onSuccess: () => {
            onOpenChange(false);
            onDeleted?.();
          },
        })
      }
    />
  );
};

/**
 * Delete a course nobody has ever enrolled in or bought: draft, waiting for
 * review or published. Once anyone has, it's part of their record, so a line
 * saying so replaces the button. The server checks again on delete.
 */
export const DeleteCourseButton = ({ course }: { course: Course }) => {
  const t = useTranslations("courseBuilder.courseActions.delete");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const usage = useCourseUsage(course.id);
  if (usage.data && !usage.data.deletable) {
    return <p className="text-foreground-muted text-sm">{t("blocked")}</p>;
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" />
        {t("button")}
      </Button>
      <DeleteCourseDialog
        course={course}
        open={open}
        onOpenChange={setOpen}
        onDeleted={() => router.replace("/courses")}
      />
    </>
  );
};
