"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  FileKey2,
  Gauge,
  LayoutDashboard,
  Lock,
  Scale,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";

import { usePermission, useUser } from "@datarango/auth";
import {
  asDifficulty,
  Badge,
  CompetitionGradesPanel,
  Button,
  ConfirmDestructive,
  createColumns,
  DataTable,
  DetailTabs,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DEFAULT_GRADING,
  DifficultyBadge,
  DifficultySelect,
  GradingFields,
  GradingSummary,
  Input,
  PageLayout,
  PrizeFields,
  PrizeSummary,
  PropertyList,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  StatCard,
  Textarea,
  gradingProblem,
  prizeDraftFrom,
  prizeDraftProblem,
  prizeInputFrom,
  type Column,
  type CompetitionGrading,
  type Difficulty,
  LeaderboardTable,
} from "@datarango/ui";

import { BackButton, Field, FormSection, Notice, useFormatDate } from "@/components/console-ui";
import {
  HIGHER_IS_BETTER,
  useCloseCompetition,
  useCompetition,
  awaitingPrizeApproval,
  useCompetitionEntries,
  useCompetitionGrades,
  usePublishResults,
  useSetCompetitionVisibility,
  useSetManualGrade,
  useDeleteCompetition,
  useLeaderboard,
  useOpenCompetition,
  useUpdateCompetition,
  type Competition,
  type CompetitionEntry,
  type Metric,
} from "@/hooks/arena";
import { AnswerKeyDialog } from "@/components/answer-key";
import { OrgWalletHint } from "@/components/org-wallet-hint";

const METRICS: Metric[] = ["accuracy", "f1", "rocAuc", "mae", "rmse", "logLoss"];

/** `datetime-local` wants local wall time without a zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * One competition: what it is, where its entries stand, and — for the member
 * who runs it — edit or delete while it's a draft, open it, close it.
 *
 * Arena makes the owner the only one who can change it or see everyone's
 * entries; other members see the details and the leaderboard.
 */
export default function CompetitionDetailPage() {
  const competitionId = useParams().id as string;
  const t = useTranslations("console.competitionDetail");
  const tl = useTranslations("console.competitions");
  const tm = useTranslations("competitions.metric");
  const td = useTranslations("difficulty");
  const tk = useTranslations("console.answerKey");
  const tn = useTranslations("console.newCompetition");
  const [keyOpen, setKeyOpen] = useState(false);
  const formatDate = useFormatDate();
  const router = useRouter();
  const user = useUser();
  const canManage = usePermission("org.competitions.manage");

  const { data, isLoading } = useCompetition(competitionId);
  const competition = data?.competition;
  const yours = !!competition && !!user && competition.ownerId === user.id;
  const manageable = yours && canManage;

  const { data: entries, isLoading: entriesLoading } = useCompetitionEntries(
    competitionId,
    yours && competition?.status !== "draft",
  );
  const { data: board } = useLeaderboard(competitionId, competition?.status !== "draft");

  const open = useOpenCompetition(competitionId);
  const remove = useDeleteCompetition(competitionId);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "close" | null>(null);

  const back = <BackButton key="back" href="/competitions" label={t("back")} />;

  if (isLoading) {
    return (
      <PageLayout title={t("loading")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!competition) {
    return (
      <PageLayout title={t("notFound")} actions={[back]}>
        <Notice title={t("notFound")} body={t("notFoundHint")} />
      </PageLayout>
    );
  }

  const isDraft = competition.status === "draft";
  // Open competitions stay editable and deletable until the first submission.
  const changeable =
    isDraft || (competition.status === "open" && !!entries && entries.submissionCount === 0);
  const endsInFuture = !!competition.endsAt && new Date(competition.endsAt) > new Date();

  const actions = [back];
  if (manageable && changeable) {
    actions.push(
      <Button key="edit" variant="outline" onClick={() => setEditing(true)}>
        {t("edit")}
      </Button>,
      <Button key="delete" variant="outline" onClick={() => setConfirm("delete")}>
        {t("delete")}
      </Button>,
    );
  }
  if (manageable && isDraft) {
    actions.push(
      <Button
        key="open"
        disabled={
          !endsInFuture ||
          !competition.hasSolution ||
          awaitingPrizeApproval(competition) ||
          open.isPending
        }
        title={
          !competition.hasSolution
            ? tk("needed")
            : awaitingPrizeApproval(competition)
              ? t("prizeApproval.blocksOpen")
              : endsInFuture
                ? undefined
                : tl("openNeedsDate")
        }
        onClick={() => open.mutate()}
      >
        {tl("openEntries")}
      </Button>,
    );
  }
  if (manageable && competition.status !== "closed") {
    actions.push(
      <Button key="key" variant="outline" onClick={() => setKeyOpen(true)}>
        {competition.hasSolution ? tk("replace") : tk("upload")}
      </Button>,
    );
  }
  if (manageable && competition.status === "open") {
    actions.push(
      <Button key="close" variant="destructive" onClick={() => setConfirm("close")}>
        {tl("close")}
      </Button>,
    );
  }

  return (
    <PageLayout
      title={competition.title}
      subtitle={competition.summary || undefined}
      actions={actions}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          appearance={competition.status === "closed" ? "outline" : "soft"}
          tone={competition.status === "open" ? "success" : "neutral"}
        >
          {tl(`statuses.${competition.status}`)}
        </Badge>
        <Badge appearance="outline" tone="neutral">
          {competition.orgId && !competition.isPublic ? (
            <Lock className="size-3" />
          ) : (
            <Trophy className="size-3" />
          )}
          {competition.orgId && !competition.isPublic ? tl("private") : tl("public")}
        </Badge>
        <span className="text-muted-foreground font-mono text-xs">{competition.slug}</span>
      </div>

      {competition.prize?.kind === "cash" &&
        competition.prizeApproval &&
        competition.status === "draft" && (
          <Notice
            title={t(`prizeApproval.${competition.prizeApproval.status}`)}
            body={
              competition.prizeApproval.note ??
              t(`prizeApproval.${competition.prizeApproval.status}Hint`)
            }
          />
        )}

      {isDraft && manageable && !competition.hasSolution && (
        <Notice title={t("noAnswerKey")} body={t("noAnswerKeyHint")} />
      )}

      <DetailTabs
        tabs={[
          {
            value: "details",
            label: t("details"),
            icon: LayoutDashboard,
            content: (
              <FormSection title={t("details")} cols={1}>
                <PropertyList
                  items={[
                    {
                      label: t("scoring"),
                      icon: Gauge,
                      value: `${tm(competition.metric)} · ${
                        HIGHER_IS_BETTER[competition.metric] ? tl("higher") : tl("lower")
                      }`,
                    },
                    {
                      label: t("starts"),
                      icon: CalendarClock,
                      value: competition.startsAt ? formatDate(competition.startsAt) : t("onOpen"),
                    },
                    {
                      label: t("ends"),
                      icon: Clock,
                      value: competition.endsAt ? formatDate(competition.endsAt) : undefined,
                    },
                    {
                      label: t("dailyCap"),
                      icon: Users,
                      value: t("dailyCapValue", { count: competition.maxSubmissionsPerDay }),
                    },
                    {
                      label: td("label"),
                      value: <DifficultyBadge value={competition.difficulty} />,
                    },
                    {
                      label: t("reward"),
                      icon: Coins,
                      value: <PrizeSummary prize={competition.prize} />,
                    },
                    ...(competition.orgId
                      ? [
                          {
                            label: t("visibility.title"),
                            icon: competition.isPublic ? Trophy : Lock,
                            value: (
                              <VisibilitySwitch competition={competition} canChange={manageable} />
                            ),
                          },
                        ]
                      : []),
                    {
                      label: tn("grading"),
                      icon: Scale,
                      value: <GradingSummary grading={competition.grading} />,
                    },
                    {
                      label: t("answerKey"),
                      icon: FileKey2,
                      value: competition.hasSolution ? t("answerKeyReady") : t("answerKeyMissing"),
                    },
                    ...(competition.publicSharePercent != null
                      ? [
                          {
                            label: t("publicShare"),
                            icon: Trophy,
                            value: t("publicShareValue", {
                              percent: competition.publicSharePercent,
                            }),
                          },
                        ]
                      : []),
                    { label: t("created"), value: formatDate(competition.createdAt) },
                    {
                      label: t("opened"),
                      value: competition.openedAt ? formatDate(competition.openedAt) : t("notYet"),
                    },
                    {
                      label: t("closed"),
                      value: competition.closedAt ? formatDate(competition.closedAt) : t("notYet"),
                    },
                    {
                      label: t("resultsPublished"),
                      value: competition.resultsPublishedAt
                        ? formatDate(competition.resultsPublishedAt)
                        : t("notYet"),
                    },
                  ]}
                />
              </FormSection>
            ),
          },
          {
            value: "entries",
            label: t("entries"),
            icon: Users,
            count: entries?.participantCount,
            hidden: isDraft || !yours,
            content: (
              <EntriesSection
                competition={competition}
                entries={entries?.entries ?? []}
                loading={entriesLoading}
                totals={entries}
              />
            ),
          },
          {
            value: "leaderboard",
            label: t("leaderboard"),
            icon: Trophy,
            hidden: isDraft,
            content: (
              <FormSection title={t("leaderboard")} cols={1}>
                <LeaderboardTable entries={board?.entries ?? []} empty={t("leaderboardEmpty")} />
              </FormSection>
            ),
          },
          {
            value: "grading",
            label: t("grading"),
            icon: Scale,
            hidden: !yours || competition.status !== "closed",
            content: <GradingSection competitionId={competition.id} canManage={manageable} />,
          },
        ]}
      />

      {editing && <EditDialog competition={competition} onDone={() => setEditing(false)} />}
      {keyOpen && <AnswerKeyDialog competition={competition} onDone={() => setKeyOpen(false)} />}

      {confirm === "delete" && (
        <ConfirmDialog
          title={t("deleteTitle", { title: competition.title })}
          body={isDraft ? t("deleteBody") : t("deleteOpenBody")}
          pending={remove.isPending}
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            remove.mutate(undefined, { onSuccess: () => router.replace("/competitions") })
          }
        />
      )}
      {confirm === "close" && (
        <CloseConfirm competition={competition} onDone={() => setConfirm(null)} />
      )}
    </PageLayout>
  );
}

const EntriesSection = ({
  competition,
  entries,
  totals,
  loading,
}: {
  competition: Competition;
  entries: CompetitionEntry[];
  totals?: {
    participantCount: number;
    scoredCount: number;
    pendingCount: number;
    failedCount: number;
  };
  loading: boolean;
}) => {
  const t = useTranslations("console.competitionDetail");
  const formatDate = useFormatDate();
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const columns = useMemo(
    () =>
      createColumns<CompetitionEntry>({
        columns: [
          {
            id: "participant",
            header: t("participant"),
            accessorFn: (e) => e.displayName || e.userId.slice(0, 8),
            cell: ({ row }) => (
              <span className="text-foreground font-medium">
                {row.original.displayName || row.original.userId.slice(0, 8)}
              </span>
            ),
          },
          {
            id: "submissions",
            header: t("submissions"),
            accessorFn: (e) => e.submissionCount,
          },
          {
            id: "state",
            header: t("state"),
            enableSorting: false,
            cell: ({ row }) => {
              const e = row.original;
              if (e.submissionCount === 0) {
                return <span className="text-muted-foreground">{t("noSubmissions")}</span>;
              }
              return (
                <span className="flex flex-wrap gap-1.5">
                  {e.scoredCount > 0 && (
                    <Badge appearance="soft" tone="success">
                      {t("scoredCount", { count: e.scoredCount })}
                    </Badge>
                  )}
                  {e.pendingCount > 0 && (
                    <Badge appearance="soft" tone="neutral">
                      {t("pendingCount", { count: e.pendingCount })}
                    </Badge>
                  )}
                  {e.failedCount > 0 && (
                    <Badge appearance="soft" tone="danger">
                      {t("failedCount", { count: e.failedCount })}
                    </Badge>
                  )}
                </span>
              );
            },
          },
          {
            id: "best",
            header: t("bestScore"),
            accessorFn: (e) => (e.bestScore == null ? null : Number(e.bestScore)),
            cell: ({ row }) => (
              <span className="font-mono tabular-nums">{row.original.bestScore ?? "—"}</span>
            ),
          },
          {
            id: "last",
            header: t("lastSubmitted"),
            accessorFn: (e) => e.lastSubmittedAt,
            cell: ({ row }) =>
              row.original.lastSubmittedAt ? formatDate(row.original.lastSubmittedAt) : "—",
          },
          {
            id: "joined",
            header: t("joined"),
            accessorFn: (e) => e.joinedAt,
            cell: ({ row }) => formatDate(row.original.joinedAt),
          },
        ] satisfies Column<CompetitionEntry>[],
      }),
    [t, formatDate],
  );

  return (
    <FormSection
      title={t("entries")}
      description={HIGHER_IS_BETTER[competition.metric] ? t("bestIsHighest") : t("bestIsLowest")}
      cols={1}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("participants")} value={totals?.participantCount ?? 0} icon={Users} />
        <StatCard label={t("scored")} value={totals?.scoredCount ?? 0} icon={CheckCircle2} />
        <StatCard label={t("pending")} value={totals?.pendingCount ?? 0} icon={Clock} />
        <StatCard label={t("failed")} value={totals?.failedCount ?? 0} icon={XCircle} />
      </div>
      {loading ? (
        <Skeleton skeleton="table" rows={4} columns={5} />
      ) : (
        <DataTable
          columns={columns}
          data={entries.slice((page - 1) * pageSize, page * pageSize)}
          total={entries.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          showPageSizeChange={false}
          sortable
          empty={{ title: t("noEntries"), description: t("noEntriesHint") }}
        />
      )}
    </FormSection>
  );
};

const EditDialog = ({ competition, onDone }: { competition: Competition; onDone: () => void }) => {
  const t = useTranslations("console.competitionDetail");
  const tn = useTranslations("console.newCompetition");
  const tm = useTranslations("competitions.metric");
  const update = useUpdateCompetition(competition.id);

  const [title, setTitle] = useState(competition.title);
  const [summary, setSummary] = useState(competition.summary);
  const [metric, setMetric] = useState<Metric>(competition.metric);
  const [startsAt, setStartsAt] = useState(toLocalInput(competition.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(competition.endsAt));
  const [maxPerDay, setMaxPerDay] = useState(competition.maxSubmissionsPerDay);
  const [prize, setPrize] = useState(() => prizeDraftFrom(competition.prize));
  const cashPrizes = useFlag(FLAGS.cashPrizes);
  const prizeLocked = competition.status !== "draft";
  const [grading, setGrading] = useState<CompetitionGrading>(
    competition.grading ?? DEFAULT_GRADING,
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(asDifficulty(competition.difficulty));
  const td = useTranslations("difficulty");

  const timelineBad = !!startsAt && !!endsAt && new Date(endsAt) <= new Date(startsAt);
  const valid =
    title.trim().length > 0 &&
    !timelineBad &&
    maxPerDay >= 1 &&
    (prizeLocked || !prizeDraftProblem(prize)) &&
    !gradingProblem(grading);

  const save = () =>
    update.mutate(
      {
        title: title.trim(),
        summary: summary.trim(),
        metric,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        maxSubmissionsPerDay: maxPerDay,
        // Once open the prize is held or approved as it stands; arena refuses changes.
        ...(prizeLocked ? {} : { prize: prizeInputFrom(prize) }),
        grading,
        difficulty,
      },
      { onSuccess: onDone },
    );

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editBody")}</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-4 overflow-y-auto md:grid-cols-2">
          <Field label={tn("fieldTitle")} htmlFor="c-title" span="full">
            <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={tn("summary")} htmlFor="c-summary" span="full">
            <Textarea
              id="c-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </Field>
          <Field label={t("scoring")} span="full" htmlFor="competition-metric">
            <Select value={metric} onValueChange={(v) => setMetric(v as Metric)}>
              <SelectTrigger id="competition-metric">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {tm(m)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={td("label")} htmlFor="c-difficulty">
            <DifficultySelect id="c-difficulty" value={difficulty} onChange={setDifficulty} />
          </Field>
          <Field label={t("starts")} htmlFor="c-starts" hint={t("startsHint")}>
            <Input
              id="c-starts"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </Field>
          <Field
            label={t("ends")}
            htmlFor="c-ends"
            hint={timelineBad ? t("timelineInvalid") : undefined}
          >
            <Input
              id="c-ends"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </Field>
          <Field label={t("dailyCap")} htmlFor="c-cap">
            <Input
              id="c-cap"
              type="number"
              min={1}
              value={maxPerDay}
              onChange={(e) => setMaxPerDay(Number(e.target.value))}
            />
          </Field>
          <Field label={tn("rewards")} span="full">
            {prizeLocked ? (
              <p className="text-muted-foreground text-sm">{t("prizeLocked")}</p>
            ) : (
              <>
                <PrizeFields
                  value={prize}
                  onChange={setPrize}
                  idPrefix="e-prize"
                  allowCash={cashPrizes}
                />
                <OrgWalletHint prize={prize} />
              </>
            )}
          </Field>
          <Field label={tn("grading")} span="full">
            <GradingFields value={grading} onChange={setGrading} idPrefix="e-grading" />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
          <Button disabled={!valid || update.isPending} onClick={save}>
            {update.isPending ? t("saving") : t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Deleting and closing are both final, so both are held. */
const ConfirmDialog = ({
  title,
  body,
  confirmLabel,
  pending,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  /** Defaults to "Hold to delete". */
  confirmLabel?: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => (
  <ConfirmDestructive
    open
    onOpenChange={(o) => !o && onCancel()}
    title={title}
    description={body}
    confirmLabel={confirmLabel}
    pending={pending}
    onConfirm={onConfirm}
  />
);

const CloseConfirm = ({
  competition,
  onDone,
}: {
  competition: Competition;
  onDone: () => void;
}) => {
  const t = useTranslations("console.competitions.closeDialog");
  const close = useCloseCompetition(competition.id);
  return (
    <ConfirmDialog
      title={t("title", { title: competition.title })}
      body={t("body")}
      confirmLabel={t("hold")}
      pending={close.isPending}
      onCancel={onDone}
      onConfirm={() => close.mutate(undefined, { onSuccess: onDone })}
    />
  );
};

/** Grading after the close: the parts of every grade, or the organizer's own grades. */
const GradingSection = ({
  competitionId,
  canManage,
}: {
  competitionId: string;
  canManage: boolean;
}) => {
  const t = useTranslations("console.competitionDetail");
  const { data } = useCompetitionGrades(competitionId, true);
  const setGrade = useSetManualGrade(competitionId);
  const publish = usePublishResults(competitionId);
  return (
    <FormSection title={t("grading")} cols={1}>
      {data ? (
        <CompetitionGradesPanel
          grades={data}
          canManage={canManage}
          onGrade={(userId, grade, note) => setGrade.mutateAsync({ userId, grade, note })}
          onPublish={() => publish.mutate()}
          publishing={publish.isPending}
        />
      ) : (
        <Skeleton skeleton="table" />
      )}
    </FormSection>
  );
};

/** An org competition is the org's until the owner makes it public. */
const VisibilitySwitch = ({
  competition,
  canChange,
}: {
  competition: Competition;
  canChange: boolean;
}) => {
  const t = useTranslations("console.competitionDetail.visibility");
  const set = useSetCompetitionVisibility(competition.id);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>{competition.isPublic ? t("public") : t("private")}</span>
      {canChange && (
        <Button
          size="xs"
          variant="outline"
          disabled={set.isPending}
          title={t("hint")}
          onClick={() => set.mutate({ isPublic: !competition.isPublic })}
        >
          {competition.isPublic ? t("makePrivate") : t("makePublic")}
        </Button>
      )}
    </span>
  );
};
