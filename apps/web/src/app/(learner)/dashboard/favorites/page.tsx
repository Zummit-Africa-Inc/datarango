"use client";

import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { Button, EmptyState, PageLayout, Skeleton } from "@datarango/ui";

import { CourseCard } from "@/components/learning/course-card";
import { FavoriteButton } from "@/components/learning/creator";
import { useMyFavorites } from "@/hooks/creators";
import { useMyEnrollments } from "@/hooks/learning";

/** Courses the learner saved, newest first, with who made them. */
export default function FavoritesPage() {
  const t = useTranslations("favorites");
  const { data, isLoading } = useMyFavorites();
  const { data: enrollments } = useMyEnrollments();
  const enrolled = useMemo(
    () => new Set((enrollments?.enrollments ?? []).map((e) => e.courseId)),
    [enrollments],
  );
  const favorites = data?.favorites ?? [];

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")} count={favorites.length}>
      {isLoading ? (
        <Skeleton skeleton="list" />
      ) : favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={t("empty")}
          hint={t("emptyHint")}
          action={
            <Button asChild>
              <Link href="/dashboard/courses">{t("browse")}</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {favorites.map((f) => (
            <li key={f.course.id} className="flex flex-col gap-2">
              <CourseCard course={f.course} enrolled={enrolled.has(f.course.id)} />
              <div className="flex items-center justify-between gap-2 text-xs">
                <Link
                  href={`/dashboard/courses/creators/${f.creatorId}`}
                  className="text-foreground-muted hover:text-foreground truncate"
                >
                  {t("by", { name: f.creatorName })}
                </Link>
                <FavoriteButton courseId={f.course.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
}
