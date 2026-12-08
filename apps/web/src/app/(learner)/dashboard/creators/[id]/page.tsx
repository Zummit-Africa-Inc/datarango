"use client";

import { BookOpen, Globe, MapPin, UserRound } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";

import { Button, EmptyState, Skeleton } from "@datarango/ui";

import { CourseCard } from "@/components/learning/course-card";
import { CreatorAvatar, FollowButton } from "@/components/learning/creator";
import { useCreatorPage } from "@/hooks/creators";
import { useMyEnrollments } from "@/hooks/learning";

const LINKS = [
  { key: "websiteUrl", label: "Website" },
  { key: "linkedInUrl", label: "LinkedIn" },
  { key: "twitterUrl", label: "X" },
  { key: "githubUrl", label: "GitHub" },
  { key: "youtubeUrl", label: "YouTube" },
] as const;

/** A creator's page: who they are, their published courses, and a follow button. */
export default function CreatorPage() {
  const creatorId = useParams().id as string;
  const { data: page, isLoading } = useCreatorPage(creatorId);
  const { data: enrollments } = useMyEnrollments();
  const enrolled = useMemo(
    () => new Set((enrollments?.enrollments ?? []).map((e) => e.courseId)),
    [enrollments],
  );

  if (isLoading) return <Skeleton skeleton="profile" />;
  if (!page) {
    return (
      <EmptyState
        icon={UserRound}
        title="Creator not found"
        action={
          <Button asChild variant="outline">
            <Link href="/dashboard/courses">Browse courses</Link>
          </Button>
        }
      />
    );
  }

  const profile = page.profile;
  const links = LINKS.flatMap((l) => (profile?.[l.key] ? [{ ...l, href: profile[l.key]! }] : []));

  return (
    <div className="space-y-8">
      <header className="border-border bg-card flex flex-col gap-6 rounded-lg border p-6 sm:flex-row sm:items-start">
        <CreatorAvatar page={page} size="lg" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h1 className="font-display text-foreground text-2xl font-semibold tracking-tight">
              {page.displayName}
            </h1>
            {profile?.headline && <p className="text-foreground-muted mt-1">{profile.headline}</p>}
          </div>
          <ul className="text-foreground-muted flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <li>
              <span className="text-foreground font-semibold tabular-nums">
                {page.followerCount.toLocaleString()}
              </span>{" "}
              follower{page.followerCount === 1 ? "" : "s"}
            </li>
            <li>
              <span className="text-foreground font-semibold tabular-nums">{page.courseCount}</span>{" "}
              course{page.courseCount === 1 ? "" : "s"}
            </li>
            {profile?.location && (
              <li className="flex items-center gap-1">
                <MapPin className="size-3.5" />
                {profile.location}
              </li>
            )}
          </ul>
          {profile?.bio && (
            <p className="text-foreground max-w-prose text-sm leading-relaxed whitespace-pre-line">
              {profile.bio}
            </p>
          )}
          {links.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {links.map((l) => (
                <li key={l.key}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noreferrer nofollow"
                    className="border-border text-foreground hover:bg-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
                  >
                    <Globe className="size-3" />
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <FollowButton page={page} />
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-foreground text-xl font-semibold">Courses</h2>
        {page.courses.length === 0 ? (
          <EmptyState icon={BookOpen} title="No published courses yet" />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {page.courses.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} enrolled={enrolled.has(course.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
