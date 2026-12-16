"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Flame, Sparkles, Trophy } from "lucide-react";

import { Badge, Button, PageLayout, Skeleton, Statistics } from "@datarango/ui";

import { useLeaderboard, useStanding, type RankedPlayer } from "@/hooks/economy";

/** How many places the board shows. The server allows up to 100. */
const PLACES = 50;

/**
 * The learner leaderboard: everyone ranked by XP, with you highlighted.
 *
 * Its own page rather than a section of Achievements: the board is about
 * everybody, achievements are about you, and a ranking shown under your badges
 * read as one more thing you own.
 */
export default function LeaderboardPage() {
  const t = useTranslations("leaderboard");
  const format = useFormatter();
  const { data: board, isLoading } = useLeaderboard(PLACES);
  const { data: standing } = useStanding();

  const players = board?.players ?? [];
  const you = players.find((p) => p.isYou);

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Statistics
              label={t("rank")}
              value={you ? t("rankValue", { rank: you.rank }) : "–"}
              icon={Trophy}
              description={you ? undefined : t("notRanked", { places: PLACES })}
            />
            <Statistics
              label={t("xp")}
              value={format.number(standing?.xp ?? 0)}
              icon={Sparkles}
              description={t("level", { level: standing?.level ?? 1 })}
            />
            <Statistics
              label={t("streak")}
              value={format.number(standing?.currentStreak ?? 0)}
              icon={Flame}
            />
          </div>

          {players.length === 0 ? (
            <div className="border-hairline bg-card rounded-xs border px-4 py-8 text-center text-sm">
              <p className="text-muted-foreground">{t("empty")}</p>
              <Button asChild className="mt-4" size="sm" variant="secondary">
                <Link href="/dashboard/my-courses">{t("myCourses")}</Link>
              </Button>
            </div>
          ) : (
            <ul className="border-hairline bg-card rounded-xs border">
              {players.map((player) => (
                <LeaderboardRow key={player.userId} player={player} />
              ))}
            </ul>
          )}
        </>
      )}
    </PageLayout>
  );
}

const LeaderboardRow = ({ player }: { player: RankedPlayer }) => {
  const t = useTranslations("leaderboard");
  const format = useFormatter();
  return (
    <li
      className={`border-hairline flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0 ${
        player.isYou ? "bg-muted/40" : ""
      }`}
    >
      <span className="text-muted-foreground mono-data w-6 shrink-0 text-end text-xs">
        {format.number(player.rank)}
      </span>
      <span className="text-ink min-w-0 flex-1 truncate font-medium">{player.displayName}</span>
      {player.isYou && <Badge variant="outline">{t("you")}</Badge>}
      {player.currentStreak > 0 && (
        <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
          <Flame className="size-3.5" />
          {format.number(player.currentStreak)}
        </span>
      )}
      <span className="text-muted-foreground shrink-0 text-xs">
        {t("levelShort", { level: player.level })}
      </span>
      <span className="text-ink mono-data w-20 shrink-0 text-end font-medium">
        {format.number(player.xp)}
      </span>
    </li>
  );
};
