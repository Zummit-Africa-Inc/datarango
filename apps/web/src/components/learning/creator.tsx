"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { Globe, Heart, MapPin, UserCheck, UserPlus } from "lucide-react";

import { Button, cn } from "@datarango/ui";

import {
  useCreatorPage,
  useFavoriteIds,
  useFollowCreator,
  useToggleFavorite,
  useUnfollowCreator,
  type CreatorPage,
} from "@/hooks/creators";

export const CreatorAvatar = ({
  page,
  size = "md",
}: {
  page: Pick<CreatorPage, "displayName" | "profile">;
  size?: "md" | "lg";
}) => {
  const box = size === "lg" ? "size-20 text-2xl" : "size-10 text-sm";
  return page.profile?.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- creator-supplied external image
    <img
      src={page.profile.avatarUrl}
      alt=""
      className={cn("border-border shrink-0 rounded-full border object-cover", box)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "bg-primary-soft text-primary grid shrink-0 place-items-center rounded-full font-semibold",
        box,
      )}
    >
      {page.displayName.slice(0, 1).toUpperCase()}
    </span>
  );
};

/** Follow or unfollow; hidden on your own page. */
export const FollowButton = ({ page, size }: { page: CreatorPage; size?: "sm" | "default" }) => {
  const follow = useFollowCreator(page.creatorId);
  const unfollow = useUnfollowCreator(page.creatorId);
  if (page.isSelf) return null;
  const busy = follow.isPending || unfollow.isPending;
  const t = useTranslations("creator");
  return page.isFollowing ? (
    <Button size={size} variant="outline" disabled={busy} onClick={() => unfollow.mutate()}>
      <UserCheck className="size-4" />
      {t("following")}
    </Button>
  ) : (
    <Button size={size} disabled={busy || page.isBlocked} onClick={() => follow.mutate()}>
      <UserPlus className="size-4" />
      {t("follow")}
    </Button>
  );
};

/** Who made the course, linking to their page, with a follow button. */
export const CreatorStrip = ({ creatorId }: { creatorId: string }) => {
  const t = useTranslations("creator");
  const { data: page } = useCreatorPage(creatorId);
  if (!page) return null;
  return (
    <div className="border-border mt-5 flex flex-wrap items-center gap-3 border-t pt-4">
      <Link
        href={`/dashboard/courses/creators/${creatorId}`}
        className="group flex min-w-0 items-center gap-3"
      >
        <CreatorAvatar page={page} />
        <span className="min-w-0">
          <span className="text-foreground block truncate text-sm font-medium group-hover:underline group-hover:underline-offset-2">
            {page.displayName}
          </span>
          <span className="text-foreground-muted block truncate text-xs">
            {page.profile?.headline ??
              t("stats", { followers: page.followerCount, courses: page.courseCount })}
          </span>
        </span>
      </Link>
      <FollowButton page={page} size="sm" />
    </div>
  );
};

/** The public links a creator can set, in the order they're shown. */
export const CREATOR_LINKS = [
  { key: "websiteUrl", label: "Website" },
  { key: "linkedInUrl", label: "LinkedIn" },
  { key: "twitterUrl", label: "X" },
  { key: "githubUrl", label: "GitHub" },
  { key: "youtubeUrl", label: "YouTube" },
] as const;

export const CreatorLinks = ({ profile }: { profile: CreatorPage["profile"] }) => {
  const t = useTranslations("creator");
  const links = CREATOR_LINKS.flatMap((l) =>
    profile?.[l.key] ? [{ ...l, href: profile[l.key]! }] : [],
  );
  if (links.length === 0) return null;
  return (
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
            {l.key === "websiteUrl" ? t("website") : l.label}
          </a>
        </li>
      ))}
    </ul>
  );
};

/**
 * "About the creator" on a course page: their public profile (headline, bio,
 * location, links) as they set it in Studio, with a link to their page.
 */
export const CreatorCard = ({ creatorId }: { creatorId: string }) => {
  const t = useTranslations("creator");
  const { data: page } = useCreatorPage(creatorId);
  if (!page) return null;
  const profile = page.profile;
  const href = `/dashboard/courses/creators/${creatorId}`;
  return (
    <section className="border-border bg-card space-y-3 rounded-lg border p-5">
      <h2 className="text-foreground-muted text-xs font-medium tracking-wide uppercase">
        {t("about")}
      </h2>
      <Link href={href} className="group flex min-w-0 items-center gap-3">
        <CreatorAvatar page={page} />
        <span className="min-w-0">
          <span className="text-foreground block truncate font-medium group-hover:underline group-hover:underline-offset-2">
            {page.displayName}
          </span>
          {profile?.headline && (
            <span className="text-foreground-muted block text-xs">{profile.headline}</span>
          )}
        </span>
      </Link>
      <p className="text-foreground-muted flex flex-wrap gap-x-3 gap-y-1 text-xs">
        <span>{t("followers", { count: page.followerCount })}</span>
        <span>{t("courses", { count: page.courseCount })}</span>
        {profile?.location && (
          <span className="flex items-center gap-1">
            <MapPin className="size-3" />
            {profile.location}
          </span>
        )}
      </p>
      {profile?.bio && (
        <p className="text-foreground line-clamp-6 text-sm leading-relaxed whitespace-pre-line">
          {profile.bio}
        </p>
      )}
      <CreatorLinks profile={profile} />
      <div className="flex flex-wrap gap-2">
        <FollowButton page={page} size="sm" />
        <Button asChild size="sm" variant="outline">
          <Link href={href}>{t("viewProfile")}</Link>
        </Button>
      </div>
    </section>
  );
};

/** Save a course to your favorites. */
export const FavoriteButton = ({
  courseId,
  className,
}: {
  courseId: string;
  className?: string;
}) => {
  const { data } = useFavoriteIds();
  const toggle = useToggleFavorite();
  const saved = (data?.courseIds ?? []).includes(courseId);
  const t = useTranslations("creator");
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      aria-pressed={saved}
      disabled={toggle.isPending || !data}
      onClick={() => toggle.mutate({ courseId, favorite: !saved })}
    >
      <Heart className={cn("size-4", saved && "text-rose-solid fill-current")} />
      {saved ? t("saved") : t("save")}
    </Button>
  );
};
