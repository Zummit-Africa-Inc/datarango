import { Lock } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@datarango/ui";

import type { BadgeCriterion, EarnableBadge } from "@/hooks/economy";

/**
 * The picture on a badge. A square tile whose art shows what the badge is for:
 * an open book for lessons, a marked answer sheet for quizzes, a graduation
 * cap for finished courses, a flame for streaks and a star for levels. The
 * number in the corner is the milestone (10 lessons, a 7-day streak, level 5),
 * so two badges of the same kind are told apart at a glance.
 *
 * Each kind has its own accent colour. A badge not yet earned is drawn in
 * grey with a lock, so the shelf shows what there is to earn without
 * pretending it has been.
 *
 * Decorative: the badge's name is always rendered next to it.
 */

const TILE: Record<BadgeCriterion, string> = {
  lessonsCompleted: "bg-sky-tile text-sky-tile-foreground",
  quizzesPassed: "bg-violet-tile text-violet-tile-foreground",
  coursesCompleted: "bg-lime-tile text-lime-tile-foreground",
  streakDays: "bg-amber-tile text-amber-tile-foreground",
  xpTotal: "bg-teal-tile text-teal-tile-foreground",
};

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Art per kind, drawn on a 96 × 96 grid in the tile's foreground colour. */
const ART: Record<BadgeCriterion, ReactNode> = {
  // An open book with lines of text on both pages.
  lessonsCompleted: (
    <>
      <path
        d="M48 31c-7-5-16-6-27-5v38c11-1 20 0 27 5 7-5 16-6 27-5V26c-11-1-20 0-27 5z"
        fill="currentColor"
        opacity={0.18}
      />
      <path
        d="M48 31c-7-5-16-6-27-5v38c11-1 20 0 27 5 7-5 16-6 27-5V26c-11-1-20 0-27 5z"
        {...stroke}
      />
      <path d="M48 31v38" {...stroke} />
      <path
        d="M29 37c5 0 9 1 12 3M29 47c5 0 9 1 12 3M67 37c-5 0-9 1-12 3M67 47c-5 0-9 1-12 3"
        {...stroke}
        strokeWidth={3}
      />
    </>
  ),
  // An answer sheet with every answer ticked.
  quizzesPassed: (
    <>
      <rect x={25} y={17} width={46} height={58} rx={7} fill="currentColor" opacity={0.18} />
      <rect x={25} y={17} width={46} height={58} rx={7} {...stroke} />
      <path d="M33 33l3 3 6-7M33 46l3 3 6-7M33 59l3 3 6-7" {...stroke} strokeWidth={3.5} />
      <path d="M49 33h14M49 46h14M49 59h14" {...stroke} strokeWidth={3.5} />
    </>
  ),
  // A graduation cap with its tassel.
  coursesCompleted: (
    <>
      <path
        d="M28 47v14c0 5 9 9 20 9s20-4 20-9V47"
        fill="currentColor"
        fillOpacity={0.18}
        stroke="currentColor"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M48 22 82 38 48 54 14 38z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <path d="M82 38v17" {...stroke} />
      <circle cx={82} cy={60} r={4} fill="currentColor" />
    </>
  ),
  // A flame, with the cooler inner flame cut out of it.
  streakDays: (
    <>
      <path
        d="M49 14c2 11 17 18 17 36a18 18 0 0 1-36 0c0-8 3-14 8-18 1 6 3 9 7 10 0-11 1-20 4-28z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <path
        d="M48 48c5 4 8 8 8 13a8 8 0 0 1-16 0c0-5 3-9 8-13z"
        className="fill-surface"
        opacity={0.55}
      />
    </>
  ),
  // A star above the steps climbed to reach it.
  xpTotal: (
    <>
      <path
        d="M48 12 54 28.5 71.8 29.4 57.9 40.5 62.6 57.6 48 47.9 33.4 57.6 38.1 40.5 24.2 29.4 42 28.5z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <path d="M20 80h16V70h14V60" {...stroke} opacity={0.55} />
    </>
  ),
};

/** Levels are quadratic in XP: reaching level L takes 50 · L · (L − 1). */
const levelForXp = (xp: number) => Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);

/** The milestone a badge marks: a count, a number of days, or a level. */
export const badgeMilestone = (badge: Pick<EarnableBadge, "criterion" | "threshold">) =>
  badge.criterion === "xpTotal" ? levelForXp(badge.threshold) : badge.threshold;

export const BadgeArt = ({
  badge,
  earned,
  size = "md",
  className,
}: {
  badge: Pick<EarnableBadge, "criterion" | "threshold">;
  earned: boolean;
  /** `sm` for a strip of recent badges, `md` for the badge shelf. */
  size?: "sm" | "md";
  className?: string;
}) => (
  <div
    aria-hidden="true"
    className={cn(
      "relative aspect-square w-full overflow-hidden",
      size === "sm" ? "rounded-lg" : "rounded-xl",
      earned ? TILE[badge.criterion] : "bg-muted text-foreground-subtle",
      className,
    )}
  >
    <svg viewBox="0 0 96 96" className={cn("size-full", !earned && "opacity-60")}>
      {ART[badge.criterion]}
    </svg>
    <span
      className={cn(
        "bg-surface text-foreground border-border absolute right-[7%] bottom-[7%] rounded-md border font-mono leading-none font-bold tabular-nums",
        size === "sm" ? "px-1 py-0.5 text-[0.625rem]" : "px-1.5 py-1 text-xs",
        !earned && "text-foreground-muted",
      )}
    >
      {badgeMilestone(badge)}
    </span>
    {!earned && (
      <span
        className={cn(
          "bg-surface text-foreground-muted border-border absolute top-[7%] right-[7%] flex items-center justify-center rounded-md border",
          size === "sm" ? "size-4" : "size-6",
        )}
      >
        <Lock className={size === "sm" ? "size-2.5" : "size-3.5"} strokeWidth={2} />
      </span>
    )}
  </div>
);
