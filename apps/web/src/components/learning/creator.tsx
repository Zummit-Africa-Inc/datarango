"use client";

import Link from "next/link";
import { Heart, UserCheck, UserPlus } from "lucide-react";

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
  return page.isFollowing ? (
    <Button size={size} variant="outline" disabled={busy} onClick={() => unfollow.mutate()}>
      <UserCheck className="size-4" />
      Following
    </Button>
  ) : (
    <Button size={size} disabled={busy || page.isBlocked} onClick={() => follow.mutate()}>
      <UserPlus className="size-4" />
      Follow
    </Button>
  );
};

/** Who made the course, linking to their page, with a follow button. */
export const CreatorStrip = ({ creatorId }: { creatorId: string }) => {
  const { data: page } = useCreatorPage(creatorId);
  if (!page) return null;
  return (
    <div className="border-border mt-5 flex flex-wrap items-center gap-3 border-t pt-4">
      <Link
        href={`/dashboard/creators/${creatorId}`}
        className="group flex min-w-0 items-center gap-3"
      >
        <CreatorAvatar page={page} />
        <span className="min-w-0">
          <span className="text-foreground block truncate text-sm font-medium group-hover:underline group-hover:underline-offset-2">
            {page.displayName}
          </span>
          <span className="text-foreground-muted block truncate text-xs">
            {page.profile?.headline ??
              `${page.followerCount.toLocaleString()} follower${page.followerCount === 1 ? "" : "s"} · ${page.courseCount} course${page.courseCount === 1 ? "" : "s"}`}
          </span>
        </span>
      </Link>
      <FollowButton page={page} size="sm" />
    </div>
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
      {saved ? "Saved" : "Save"}
    </Button>
  );
};
