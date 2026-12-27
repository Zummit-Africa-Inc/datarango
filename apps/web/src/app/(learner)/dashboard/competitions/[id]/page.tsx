"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Code2,
  Database,
  FileUp,
  Gauge,
  Medal,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";

import { ApiError } from "@datarango/api";
import { useUser } from "@datarango/auth";
import {
  Badge,
  Button,
  CatalogueCover,
  cn,
  DifficultyBadge,
  EmptyState,
  ProgressBar,
  PropertyList,
  Skeleton,
  TabList,
  TabPanel,
  UserAvatar,
  GradingSummary,
  usePrizeAmount,
  PrizeShort,
  PrizeSummary,
  useTabParam,
} from "@datarango/ui";

import {
  competitionPhase,
  PhaseBadge,
  PrizeLabel,
  useDeadlineLabel,
  useFormatDuration,
  useMetricLabel,
  useNow,
} from "@/components/competitions/competition-meta";
import {
  CODE_FILE_ACCEPT,
  CODE_MAX_BYTES,
  METRIC_HIGHER_IS_BETTER,
  SUBMISSION_MAX_BYTES,
  useCompetition,
  useCompleteSubmission,
  useCreateSubmissionUpload,
  useJoinCompetition,
  useLeaderboard,
  useMyGrade,
  usePayoutAccount,
  useMySubmissions,
  putCodeToTicket,
  putSubmissionToTicket,
  UploadError,
  type Competition,
  type Leaderboard,
  type LeaderboardEntry,
  type MySubmissions,
  type SubmissionStatus,
} from "@/hooks/arena";

const COMPETITION_TABS = ["leaderboard", "submissions", "rules"] as const;

/** Day, month and time: when a competition opens, closes, or got a submission. */
const DATE_TIME = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } as const;

const MEDALS = ["text-amber-solid", "text-foreground-muted", "text-rose-solid"];

/** One board's standings. Rank comes from the API, so ties share a place. */
function StandingsTable({
  entries,
  scoreLabel,
  meId,
}: {
  entries: LeaderboardEntry[];
  scoreLabel: string;
  meId?: string;
}) {
  const t = useTranslations("competitions.detail");
  const format = useFormatter();
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-foreground-muted border-border border-b text-start text-xs">
          <th className="w-16 px-4 py-2.5 font-medium">{t("rank")}</th>
          <th className="px-4 py-2.5 font-medium">{t("participant")}</th>
          <th className="px-4 py-2.5 text-end font-medium">{scoreLabel}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => {
          const me = entry.userId === meId;
          return (
            <tr
              key={entry.submissionId}
              aria-current={me ? "true" : undefined}
              className={cn("border-border border-b last:border-b-0", me && "bg-primary-soft/60")}
            >
              <td className="px-4 py-3">
                <span className="inline-flex items-center gap-1.5 font-mono font-medium">
                  {entry.rank <= 3 && (
                    <Medal aria-hidden className={cn("size-4", MEDALS[entry.rank - 1])} />
                  )}
                  {format.number(entry.rank)}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="flex items-center gap-2.5">
                  <UserAvatar className="size-7" name={entry.displayName} />
                  <span className="text-foreground truncate">{entry.displayName}</span>
                  {me && (
                    <Badge appearance="soft" tone="primary">
                      {t("you")}
                    </Badge>
                  )}
                </span>
              </td>
              <td className="px-4 py-3 text-end font-mono">{formatScore(format, entry.score)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const SubmissionBadge = ({ status }: { status: SubmissionStatus }) => {
  const t = useTranslations("competitions.detail.status");
  switch (status) {
    case "pendingScoring":
      return <Badge appearance="outline">{t("pending")}</Badge>;
    case "scored":
      return <Badge tone="success">{t("scored")}</Badge>;
    case "failed":
      return <Badge tone="danger">{t("failed")}</Badge>;
    default:
      return <Badge appearance="outline">{t("uploading")}</Badge>;
  }
};

/**
 * Scores arrive as decimal strings so no precision is lost on the wire. They
 * are shown in the reader's number format with exactly the decimals sent.
 */
const formatScore = (format: ReturnType<typeof useFormatter>, score: string) => {
  const value = Number(score);
  if (!Number.isFinite(value)) return score;
  const decimals = Math.min(20, (score.split(".")[1] ?? "").length);
  return format.number(value, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

export default function CompetitionDetailPage() {
  const t = useTranslations("competitions.detail");
  const format = useFormatter();
  const deadlineLabel = useDeadlineLabel();
  const metricLabel = useMetricLabel();
  const competitionId = useParams().id as string;
  // The open tab lives in the URL (?tab=), so a link or a reload lands on it.
  const [tab, setTab] = useTabParam(COMPETITION_TABS, "leaderboard");
  const now = useNow();
  const user = useUser();

  const { data: detail, isLoading } = useCompetition(competitionId);
  const competition = detail?.competition;
  const joined = detail?.joined ?? false;
  const isOpen = competition?.status === "open";

  const { data: leaderboard } = useLeaderboard(competitionId, isOpen);
  const { data: mine } = useMySubmissions(competitionId, joined);

  if (isLoading) return <Skeleton skeleton="page" />;

  if (!competition) {
    return (
      <EmptyState
        action={
          <Button asChild variant="secondary">
            <Link href="/dashboard/competitions">{t("back")}</Link>
          </Button>
        }
        hint={t("notFoundHint")}
        icon={Trophy}
        title={t("notFound")}
      />
    );
  }

  const phase = competitionPhase(competition, now);
  const participants = leaderboard?.participantCount ?? 0;
  const meta = [
    { icon: CalendarClock, label: deadlineLabel(competition, now) },
    { icon: Users, label: t("participants", { count: participants }) },
    {
      icon: Gauge,
      label: t("metricDirection", {
        metric: metricLabel(competition.metric),
        higher: String(METRIC_HIGHER_IS_BETTER[competition.metric]),
      }),
    },
  ];

  return (
    <div className="space-y-8">
      <Link
        className="text-foreground-muted hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
        href="/dashboard/competitions"
      >
        <ArrowLeft className="size-4" />
        {t("all")}
      </Link>

      <header>
        <CatalogueCover icon={Trophy} iconTile id={competition.id} title={competition.title} />
        <div className="max-w-3xl">
          <div className="mt-2 mb-2 flex flex-wrap items-center gap-2">
            <PhaseBadge phase={phase} />
            <DifficultyBadge value={competition.difficulty} />
            {competition.orgId && (
              <Badge appearance="outline" tone="neutral">
                {t("orgOnly")}
              </Badge>
            )}
          </div>
          <h1 className="font-display text-foreground text-3xl leading-tight font-semibold tracking-tight">
            {competition.title}
          </h1>
          {competition.summary && (
            <p className="text-foreground-muted mt-2 text-base">{competition.summary}</p>
          )}
          <ul className="text-foreground-muted mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {meta.map(({ icon: Icon, label }) => (
              <li className="flex items-center gap-1.5" key={label}>
                <Icon aria-hidden className="size-4" />
                {label}
              </li>
            ))}
            <li>
              <PrizeLabel competition={competition} />
            </li>
          </ul>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <TabList
            activeTab={tab}
            onTabChange={setTab}
            tabs={[
              { value: "leaderboard", label: t("tabs.leaderboard") },
              {
                value: "submissions",
                label: (
                  <>
                    {t("tabs.submissions")}
                    {mine && mine.submissions.length > 0 && (
                      <span className="text-foreground-muted ms-1.5 font-mono text-xs">
                        {format.number(mine.submissions.length)}
                      </span>
                    )}
                  </>
                ),
              },
              { value: "rules", label: t("tabs.rules") },
            ]}
          />
          <TabPanel selected={tab} value="leaderboard" className="pt-5" animated={false}>
            <LeaderboardPanel competition={competition} leaderboard={leaderboard} meId={user?.id} />
          </TabPanel>
          <TabPanel selected={tab} value="submissions" className="pt-5" animated={false}>
            <SubmissionsPanel joined={joined} mine={mine} open={isOpen} />
          </TabPanel>
          <TabPanel selected={tab} value="rules" className="pt-5" animated={false}>
            <RulesPanel competition={competition} />
          </TabPanel>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <ActionCard competition={competition} joined={joined} mine={mine} now={now} />
          {joined && competition.finalizedAt && <MyGradeCard competition={competition} />}
          <Button asChild className="w-full" variant="secondary">
            <Link href={`/dashboard/datasets/${competition.datasetId}`}>
              <Database className="size-4" />
              {t("viewDataset")}
            </Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}

const LeaderboardPanel = ({
  competition,
  leaderboard,
  meId,
}: {
  competition: Competition;
  leaderboard?: Leaderboard;
  meId?: string;
}) => {
  // A closed competition with a hidden split ranks on the private rows.
  const t = useTranslations("competitions.detail.board");
  const metricLabel = useMetricLabel();
  const finalBoard = leaderboard?.board === "private";
  const metric = metricLabel(competition.metric);
  const publicShare = competition.publicSharePercent;

  return (
    <section className="space-y-3">
      <h2 className="font-display text-foreground text-lg font-semibold">
        {finalBoard ? t("final") : t("live")}
      </h2>
      {finalBoard ? (
        <p className="text-foreground-muted text-sm">
          {t("finalNote", { hidden: 100 - publicShare })}
        </p>
      ) : (
        competition.publicSharePercent < 100 && (
          <p className="text-foreground-muted text-sm">
            {t("liveNote", { share: publicShare, hidden: 100 - publicShare })}
          </p>
        )
      )}
      {!leaderboard || leaderboard.entries.length === 0 ? (
        <EmptyState hint={t("emptyHint")} icon={Trophy} title={t("empty")} />
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-lg border">
          <StandingsTable
            entries={leaderboard.entries}
            meId={meId}
            scoreLabel={finalBoard ? t("privateScore", { metric }) : t("bestScore", { metric })}
          />
        </div>
      )}
      {finalBoard && leaderboard?.publicEntries && leaderboard.publicEntries.length > 0 && (
        <details className="border-border bg-card rounded-lg border">
          <summary className="text-foreground-muted cursor-pointer px-4 py-2.5 text-sm">
            {t("publicAtClose")}
          </summary>
          <StandingsTable
            entries={leaderboard.publicEntries}
            meId={meId}
            scoreLabel={t("publicScore", { metric })}
          />
        </details>
      )}
    </section>
  );
};

const SubmissionsPanel = ({
  joined,
  mine,
  open,
}: {
  joined: boolean;
  mine?: MySubmissions;
  open: boolean;
}) => {
  const t = useTranslations("competitions.detail.submissions");
  const format = useFormatter();
  if (!joined) {
    return (
      <EmptyState hint={open ? t("joinHint") : t("didNotEnter")} icon={FileUp} title={t("none")} />
    );
  }
  if (!mine || mine.submissions.length === 0) {
    return <EmptyState hint={t("uploadHint")} icon={FileUp} title={t("noneYet")} />;
  }
  return (
    <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-lg border">
      {mine.submissions.map((submission) => (
        <li
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
          key={submission.id}
        >
          <span className="min-w-0">
            <span className="text-foreground block truncate">{submission.fileName}</span>
            {submission.submittedAt && (
              <span className="text-foreground-muted text-xs">
                {format.dateTime(new Date(submission.submittedAt), DATE_TIME)}
              </span>
            )}
          </span>
          <span className="flex items-center gap-3">
            {submission.status === "scored" && submission.score !== null && (
              <span className="font-mono">
                {submission.privateScore !== null &&
                submission.privateScore !== submission.score ? (
                  <>
                    <span className="text-foreground-muted text-xs">{t("public")} </span>
                    {formatScore(format, submission.score)}
                    <span className="text-foreground-muted text-xs"> · {t("private")} </span>
                    {formatScore(format, submission.privateScore)}
                  </>
                ) : (
                  formatScore(format, submission.score)
                )}
              </span>
            )}
            <SubmissionBadge status={submission.status} />
          </span>
        </li>
      ))}
    </ul>
  );
};

const RulesPanel = ({ competition }: { competition: Competition }) => {
  const t = useTranslations("competitions.detail.rules");
  const tp = useTranslations("competitionPrize.grading");
  const format = useFormatter();
  const metricLabel = useMetricLabel();
  const higher = METRIC_HIGHER_IS_BETTER[competition.metric];
  const perDay = competition.maxSubmissionsPerDay;
  const share = competition.publicSharePercent;
  return (
    <div className="space-y-6">
      <PropertyList
        items={[
          {
            label: t("metric"),
            value: t("metricValue", {
              metric: metricLabel(competition.metric),
              higher: String(higher),
            }),
          },
          { label: t("submissions"), value: t("submissionsValue", { perDay }) },
          {
            label: t("leaderboard"),
            value: share < 100 ? t("splitBoard", { share, hidden: 100 - share }) : t("fullBoard"),
          },
          {
            label: t("opens"),
            value: competition.startsAt
              ? format.dateTime(new Date(competition.startsAt), DATE_TIME)
              : t("openNow"),
          },
          {
            label: t("closes"),
            value: competition.endsAt
              ? format.dateTime(new Date(competition.endsAt), DATE_TIME)
              : t("noEndDate"),
          },
          {
            label: t("rewards"),
            value:
              competition.prize && competition.prize.kind !== "none" ? (
                <PrizeSummary prize={competition.prize} />
              ) : competition.tokenRewardTotal > 0 ? (
                t("rewardsValue", {
                  tokens: competition.tokenRewardTotal,
                  places: competition.tokenRewardPlacements,
                })
              ) : (
                t("kudosOnly")
              ),
          },
          {
            label: tp("mode"),
            value: <GradingSummary grading={competition.grading} />,
          },
          {
            label: t("whoCanEnter"),
            value: competition.orgId && !competition.isPublic ? t("orgMembers") : t("everyone"),
          },
        ]}
      />
      <p className="text-foreground-muted text-sm">{t("ties")}</p>
    </div>
  );
};

/** Rail: what you can do now, the clock, and the prize. */
const ActionCard = ({
  competition,
  joined,
  mine,
  now,
}: {
  competition: Competition;
  joined: boolean;
  mine?: MySubmissions;
  now: number;
}) => {
  const t = useTranslations("competitions.detail.action");
  const formatDuration = useFormatDuration();
  const phase = competitionPhase(competition, now);
  const isOpen = competition.status === "open";
  const join = useJoinCompetition(competition.id);
  const ticket = useCreateSubmissionUpload(competition.id);
  const complete = useCompleteSubmission(competition.id);

  const fileInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [code, setCode] = useState<File | null>(null);
  const needsCode = !!competition.requiresCode;
  const [sending, setSending] = useState(false);
  // Inline rather than a toast: the message sits beside the control it
  // explains, and gateway failures keep their own hook-level toasts.
  const [uploadError, setUploadError] = useState<string | null>(null);

  const todayCount = mine?.todayCount ?? 0;
  const perDay = competition.maxSubmissionsPerDay;
  const atDayCap = todayCount >= perDay;

  const submitFile = async () => {
    if (!file) return;
    // Client-side mirrors of the server's rules — the server re-checks all of
    // it, but a 30MB PDF should never leave the browser.
    if (file.size <= 0 || file.size > SUBMISSION_MAX_BYTES) {
      setUploadError(t("tooBig"));
      return;
    }
    if (needsCode && !code) {
      setUploadError(t("codeRequired"));
      return;
    }
    if (code && (code.size <= 0 || code.size > CODE_MAX_BYTES)) {
      setUploadError(t("codeTooBig"));
      return;
    }
    setSending(true);
    setUploadError(null);
    try {
      const upload = await ticket.mutateAsync({
        fileName: file.name,
        contentType: "text/csv",
        sizeBytes: file.size,
        ...(code ? { codeFileName: code.name, codeSizeBytes: code.size } : {}),
      });
      await putSubmissionToTicket(upload, file);
      if (code) await putCodeToTicket(upload, code);
      await complete.mutateAsync({ submissionId: upload.submissionId });
    } catch (error) {
      // Gateway failures already toasted from their hooks (ApiError); the
      // storage hop is the one failure only this layer can name.
      if (!(error instanceof ApiError)) {
        setUploadError(
          error instanceof UploadError
            ? t(`upload.${error.code}`, { status: error.status ?? 0 })
            : t("failed"),
        );
      }
    } finally {
      setSending(false);
      setFile(null);
      setCode(null);
      if (fileInput.current) fileInput.current.value = "";
      if (codeInput.current) codeInput.current.value = "";
    }
  };

  const clockTarget =
    phase === "upcoming" ? competition.startsAt : phase === "live" ? competition.endsAt : null;

  return (
    <div className="border-border bg-card space-y-5 rounded-lg border p-5">
      <div>
        <p className="text-foreground-muted text-xs">
          {phase === "upcoming" ? t("opensIn") : phase === "live" ? t("timeLeft") : t("status")}
        </p>
        <p className="text-foreground mt-1 font-mono text-2xl font-bold">
          {clockTarget
            ? formatDuration(new Date(clockTarget).getTime() - now)
            : phase === "live"
              ? t("noEndDate")
              : t("closed")}
        </p>
      </div>

      <div className="border-border border-t pt-4">
        <p className="text-foreground-muted text-xs">{t("prize")}</p>
        <p className="text-foreground mt-1 text-sm font-medium">
          {competition.prize && competition.prize.kind !== "none" ? (
            <PrizeShort prize={competition.prize} />
          ) : competition.tokenRewardTotal > 0 ? (
            t.rich("prizeValue", {
              tokens: competition.tokenRewardTotal,
              places: competition.tokenRewardPlacements,
              n: (chunks) => <span className="font-mono">{chunks}</span>,
            })
          ) : (
            t("kudos")
          )}
        </p>
      </div>

      <div className="border-border space-y-3 border-t pt-4">
        {!isOpen ? (
          <p className="text-foreground-muted text-sm">
            {joined ? t("closedJoined") : t("closedNotJoined")}
          </p>
        ) : !joined ? (
          <>
            <Button className="w-full" disabled={join.isPending} onClick={() => join.mutate()}>
              {join.isPending ? t("joining") : t("join")}
            </Button>
            <p className="text-foreground-muted text-xs">{t("joinNote")}</p>
          </>
        ) : atDayCap ? (
          <p className="text-foreground-muted text-sm">{t("dayCap", { perDay })}</p>
        ) : (
          <>
            <label
              className={cn(
                "border-border-strong hover:bg-muted/60 flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-3 py-5 text-center text-sm transition-colors",
                sending && "pointer-events-none opacity-60",
              )}
            >
              <FileUp aria-hidden className="text-foreground-muted size-5" />
              <span className="text-foreground font-medium">{file ? file.name : t("choose")}</span>
              <span className="text-foreground-muted text-xs">{t("fileHint")}</span>
              <input
                accept=".csv,text/csv"
                className="sr-only"
                disabled={sending}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                ref={fileInput}
                type="file"
              />
            </label>
            <label
              className={cn(
                "border-border hover:bg-muted/60 flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                sending && "pointer-events-none opacity-60",
              )}
            >
              <Code2 aria-hidden className="text-foreground-muted size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="text-foreground block truncate font-medium">
                  {code ? code.name : needsCode ? t("codeChooseRequired") : t("codeChooseOptional")}
                </span>
                <span className="text-foreground-muted block text-xs">
                  {needsCode ? t("codeHintRequired") : t("codeHintOptional")}
                </span>
              </span>
              <input
                accept={CODE_FILE_ACCEPT}
                className="sr-only"
                disabled={sending}
                onChange={(e) => setCode(e.target.files?.[0] ?? null)}
                ref={codeInput}
                type="file"
              />
            </label>
            <Button
              className="w-full"
              disabled={sending || !file || (needsCode && !code)}
              onClick={() => void submitFile()}
            >
              {sending ? t("uploading") : t("submit")}
            </Button>
          </>
        )}
        {isOpen && joined && (
          <div className="space-y-1.5">
            <div className="text-foreground-muted flex justify-between text-xs">
              <span>{t("usedToday")}</span>
              <span className="font-mono">{t("usedCount", { used: todayCount, perDay })}</span>
            </div>
            <ProgressBar value={Math.min(100, (todayCount / perDay) * 100)} />
          </div>
        )}
        {uploadError && (
          <p className="text-danger text-sm" role="alert">
            {uploadError}
          </p>
        )}
        {isOpen && joined && (
          <p className="text-foreground-muted flex items-start gap-1.5 text-xs">
            <Clock aria-hidden className="mt-0.5 size-3 shrink-0" />
            {t("scoresNote")}
          </p>
        )}
      </div>
    </div>
  );
};

/** The entrant's final grade and how it was made up, once results are final. */
const MyGradeCard = ({ competition }: { competition: Competition }) => {
  const t = useTranslations("competitions.detail.grade");
  const format = useFormatter();
  const { data } = useMyGrade(competition.id, true);
  const grade = data?.grade;
  const amount = usePrizeAmount();
  if (!grade) return null;
  const payout = data?.payout;
  // Token prizes go straight to the wallet; cash is recorded and paid by Datarango.
  const tokenWin =
    competition.prize?.kind === "token" && grade.finalRank != null
      ? competition.prize.amounts[grade.finalRank - 1]
      : undefined;
  const manual = competition.grading?.mode === "manual";
  const pts = (value: number | null) =>
    value == null ? "—" : format.number(value, { maximumFractionDigits: 1 });
  return (
    <div className="border-border bg-card space-y-3 rounded-lg border p-5">
      <div className="flex items-baseline justify-between">
        <p className="text-foreground-muted text-xs">{t("title")}</p>
        {grade.finalRank != null && (
          <Badge tone="primary" appearance="soft">
            {t("place", { place: grade.finalRank })}
          </Badge>
        )}
      </div>
      <p className="text-foreground font-mono text-3xl font-bold">{pts(grade.grade)}</p>
      {manual ? (
        grade.manualNote && <p className="text-foreground-muted text-sm">{grade.manualNote}</p>
      ) : (
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
          <dt className="text-foreground-muted">{t("metric")}</dt>
          <dd className="font-mono">{pts(grade.metricPoints)}</dd>
          <dt className="text-foreground-muted">{t("speed")}</dt>
          <dd className="font-mono">{pts(grade.speedPoints)}</dd>
          {grade.readability != null && (
            <>
              <dt className="text-foreground-muted">{t("readability")}</dt>
              <dd className="font-mono">{pts(grade.readability)}</dd>
            </>
          )}
        </dl>
      )}
      {(payout || tokenWin) && (
        <p className="border-border text-foreground border-t pt-3 text-sm">
          {payout
            ? t(payout.status === "paid" ? "cashPaid" : "cashOwed", {
                amount: amount(payout.amountMinor, { kind: "cash", currency: payout.currency }),
              })
            : t("tokensWon", { amount: amount(tokenWin!, { kind: "token", currency: null }) })}
        </p>
      )}
      {payout?.status === "owed" && <PayoutAccountPrompt />}
      {grade.readabilityNotes && (
        <p className="text-foreground-muted border-border border-t pt-3 text-xs">
          {grade.readabilityNotes}
        </p>
      )}
    </div>
  );
};

/** Cash is paid by bank transfer, so a winner without bank details is asked for them. */
const PayoutAccountPrompt = () => {
  const t = useTranslations("competitions.detail.grade");
  const { data, isLoading } = usePayoutAccount();
  if (isLoading) return null;
  const has = !!data?.account;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="text-foreground-muted">
        {has ? t("payoutAccountSet") : t("payoutAccountNeeded")}
      </p>
      <Button size="sm" variant={has ? "outline" : "default"} asChild>
        <Link href="/dashboard/settings?tab=billing&view=payout#payout-account">
          {has ? t("payoutAccountEdit") : t("payoutAccountAdd")}
        </Link>
      </Button>
    </div>
  );
};
