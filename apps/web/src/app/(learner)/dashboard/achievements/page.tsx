"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import Link from "next/link";
import { Award, BadgeCheck, Flame, Lock, Sparkles } from "lucide-react";

import { Button, PageLayout, Skeleton, Statistics } from "@datarango/ui";

import { useMyCertificates } from "@/hooks/learning";
import {
  badgeProgress,
  useBadges,
  useStanding,
  type EarnableBadge,
  type Standing,
} from "@/hooks/economy";

/**
 * Achievements.
 *
 * Live as of 2026-08-28. The page that stood here assembled certificates and
 * passed quizzes because gamification had no service behind it and a badge
 * shelf would have been a fiction rendered as a record. It has one now, so XP,
 * level, streak and badges are read from it — and the certificates stay,
 * because a verifiable certificate is a stronger claim than any badge and the
 * two belong on the same page.
 *
 * Unearned badges are shown alongside earned ones with their progress. A badge
 * case that displays only what you have tells you nothing about what to do
 * next, and the thresholds are public information the server already serves to
 * anybody.
 */
export default function AchievementsPage() {
  const t = useTranslations("achievements");
  const format = useFormatter();
  const { data: standing, isLoading: loadingStanding } = useStanding();
  const { data: badgeData, isLoading: loadingBadges } = useBadges();
  const { data: certificates } = useMyCertificates();

  const badges = badgeData?.badges ?? [];
  const issued = certificates?.certificates ?? [];
  const loading = loadingStanding || loadingBadges;

  const { earned, locked } = useMemo(
    () => ({
      earned: badges.filter((b) => b.earnedAt !== null),
      locked: badges.filter((b) => b.earnedAt === null),
    }),
    [badges],
  );

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {loading ? (
        <Skeleton skeleton="page" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Statistics
              label={t("level")}
              value={format.number(standing?.level ?? 1)}
              icon={Sparkles}
              description={t("xpTotal", { xp: standing?.xp ?? 0 })}
            />
            <Statistics
              label={t("streak")}
              value={format.number(standing?.currentStreak ?? 0)}
              icon={Flame}
              description={
                standing?.longestStreak
                  ? t("best", { count: standing.longestStreak })
                  : t("noStreak")
              }
            />
            <Statistics
              label={t("badges")}
              value={t("ratio", { done: earned.length, total: badges.length })}
              icon={Award}
            />
            <Statistics
              label={t("certificates")}
              value={format.number(issued.length)}
              icon={BadgeCheck}
              description={issued.length > 0 ? t("verifiable") : undefined}
            />
          </div>

          {standing && <LevelBar standing={standing} />}

          <section>
            <h2 className="font-heading text-ink mb-3 text-lg">
              {t("badges")}{" "}
              {earned.length > 0 && (
                <span className="text-muted-foreground text-sm">
                  · {t("earnedCount", { count: earned.length })}
                </span>
              )}
            </h2>
            {badges.length === 0 ? (
              <p className="text-muted-foreground border-hairline bg-card rounded-xs border px-4 py-8 text-center text-sm">
                {t("noBadges")}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[...earned, ...locked].map((badge) => (
                  <BadgeCard badge={badge} key={badge.id} standing={standing} />
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="font-heading text-ink mb-3 text-lg">{t("certificates")}</h2>
            {issued.length === 0 ? (
              <p className="text-muted-foreground border-hairline bg-card rounded-xs border px-4 py-8 text-center text-sm">
                {t("noCertificates")}
              </p>
            ) : (
              <ul className="border-hairline bg-card rounded-xs border">
                {issued.map((certificate) => (
                  <li
                    className="border-hairline flex flex-wrap items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0"
                    key={certificate.id}
                  >
                    <BadgeCheck className="size-4 shrink-0 text-emerald-600" />
                    <span className="text-ink min-w-0 flex-1 truncate font-medium">
                      {certificate.courseTitle}
                    </span>
                    <code className="text-muted-foreground font-code shrink-0 text-xs">
                      {certificate.serial}
                    </code>
                    <Button asChild size="sm" variant="ghost">
                      {/* The public verification page — the serial is the whole
                          capability, which is why it is safe to link. */}
                      <Link href={`/verify/${certificate.serial}`}>{t("verify")}</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </PageLayout>
  );
}

/**
 * Progress through the current level, not through all XP ever. The server sends
 * both numbers for exactly this reason — a bar fed the raw total fills once and
 * never moves again.
 */
const LevelBar = ({ standing }: { standing: Standing }) => {
  const t = useTranslations("achievements");
  const percent =
    standing.xpForLevel > 0
      ? Math.min(100, Math.round((standing.xpIntoLevel / standing.xpForLevel) * 100))
      : 0;

  return (
    <div className="border-hairline bg-card rounded-xs border px-4 py-3">
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink font-medium">{t("levelN", { level: standing.level })}</span>
        <span className="text-muted-foreground mono-data text-xs">
          {t("toNext", {
            xp: standing.xpIntoLevel,
            needed: standing.xpForLevel,
            next: standing.level + 1,
          })}
        </span>
      </div>
      <div
        aria-label={t("barLabel", { level: standing.level, percent, next: standing.level + 1 })}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percent}
        className="bg-muted mt-2 h-1.5 w-full overflow-hidden rounded-full"
        role="progressbar"
      >
        <div
          className="bg-primary-500 h-full rounded-full transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

const BadgeCard = ({
  badge,
  standing,
}: {
  badge: EarnableBadge;
  standing: Standing | undefined;
}) => {
  const t = useTranslations("achievements");
  const format = useFormatter();
  const isEarned = badge.earnedAt !== null;
  const progress = Math.min(badgeProgress(badge, standing), badge.threshold);

  return (
    <div
      className={`border-hairline rounded-xs border p-4 ${isEarned ? "bg-card" : "bg-muted/30"}`}
    >
      <div className="flex items-start gap-3">
        {isEarned ? (
          <Award className="size-5 shrink-0 text-amber-500" strokeWidth={1.5} />
        ) : (
          <Lock className="text-muted-foreground size-5 shrink-0" strokeWidth={1.5} />
        )}
        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${isEarned ? "text-ink" : "text-muted-foreground"}`}>
            {badge.name}
          </p>
          <p className="text-muted-foreground mt-0.5 text-xs">{badge.description}</p>

          {isEarned ? (
            <p className="text-muted-foreground mt-2 text-xs">
              {t("earnedOn", {
                date: format.dateTime(new Date(badge.earnedAt!), { dateStyle: "medium" }),
              })}
            </p>
          ) : (
            // The number, not just a bar: "7 of 10" is what tells somebody
            // whether it is worth one more push tonight.
            <p className="text-muted-foreground mono-data mt-2 text-xs">
              {t("progress", { done: progress, total: badge.threshold })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
