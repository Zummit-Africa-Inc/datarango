"use client";

import { EyeOff, ShieldAlert, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  UnpublishCourseDialog,
} from "@datarango/ui";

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

/**
 * Delete a course nobody has ever enrolled in or bought, draft or published.
 * Hidden otherwise: once anyone has, it's part of their record and can only
 * be unpublished. The server checks again on delete.
 */
export const DeleteCourseButton = ({ course }: { course: Course }) => {
  const t = useTranslations("courseBuilder.courseActions.delete");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const usage = useCourseUsage(course.id);
  const remove = useDeleteCourse(course.id);
  if (!usage.data?.deletable) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" />
        {t("button")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("title", { title: course.title })}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, { onSuccess: () => router.replace("/courses") })
              }
            >
              {remove.isPending ? t("deleting") : t("button")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
