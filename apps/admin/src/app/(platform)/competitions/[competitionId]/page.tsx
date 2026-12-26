"use client";

import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  LayoutDashboard,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import { useStaffPermission } from "@datarango/auth";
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
  DialogClose,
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

import { AnswerKeyDialog, CloseDialog } from "@/components/competition-dialogs";
import {
  DetailPage,
  InfoCard,
  RecordHeader,
  RecordMedia,
  formatDateTime,
} from "@/components/detail-ui";
import { Field } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  HIGHER_IS_BETTER,
  METRIC_LABEL,
  useDeleteCompetition,
  useOpenCompetition,
  awaitingPrizeApproval,
  usePublishResults,
  useSetManualGrade,
  useStaffCompetition,
  useStaffCompetitionEntries,
  useStaffCompetitionGrades,
  useStaffLeaderboard,
  useUpdateCompetition,
  type Competition,
  type CompetitionEntry,
  type Metric,
} from "@/hooks/arena";

const STATUS: Record<Competition["status"], { label: string; tone: "success" | "neutral" }> = {
  draft: { label: "Draft", tone: "neutral" },
  open: { label: "Open", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

const PARENT = { label: "Competitions", href: "/competitions" };

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * One platform competition: its settings, the answer key, every entry and
 * where its submissions stand, and the leaderboard. Drafts can be edited or
 * deleted; once open it can only be closed.
 */
export default function CompetitionDetailPage() {
  const competitionId = useParams().competitionId as string;
  const router = useRouter();
  const canView = useStaffPermission("arena:competitions:view");
  const canManage = useStaffPermission("arena:competitions:manage");

  const { data, isLoading } = useStaffCompetition(canView ? competitionId : "");
  const competition = data?.competition;
  const live = !!competition && competition.status !== "draft";
  const { data: entries, isLoading: entriesLoading } = useStaffCompetitionEntries(
    competitionId,
    canView && live,
  );
  const { data: board } = useStaffLeaderboard(competitionId, canView && live);

  const open = useOpenCompetition();
  const remove = useDeleteCompetition(competitionId);
  const [dialog, setDialog] = useState<"edit" | "delete" | "close" | "key" | null>(null);

  if (!canView) {
    return (
      <DetailPage parent={PARENT}>
        <Notice
          title="You can't see competitions"
          body="This needs the arena:competitions:view permission."
        />
      </DetailPage>
    );
  }

  if (isLoading) {
    return (
      <DetailPage parent={PARENT}>
        <Skeleton skeleton="page" />
      </DetailPage>
    );
  }

  if (!competition) {
    return (
      <DetailPage parent={PARENT}>
        <Notice title="Competition not found" body="It may have been deleted." />
      </DetailPage>
    );
  }

  const isDraft = competition.status === "draft";
  // Open competitions stay editable and deletable until the first submission.
  const changeable =
    isDraft || (competition.status === "open" && !!entries && entries.submissionCount === 0);
  const canOpen = isDraft && !!competition.endsAt && new Date(competition.endsAt) > new Date();

  const actions: ReactNode[] = [];
  if (canManage && changeable) {
    actions.push(
      <Button key="edit" size="sm" variant="outline" onClick={() => setDialog("edit")}>
        Edit
      </Button>,
      <Button key="delete" size="sm" variant="outline" onClick={() => setDialog("delete")}>
        Delete
      </Button>,
    );
  }
  if (canManage && isDraft) {
    actions.push(
      <Button key="key" size="sm" variant="outline" onClick={() => setDialog("key")}>
        {competition.hasSolution ? "Replace answer key" : "Upload answer key"}
      </Button>,
      <Button
        key="open"
        size="sm"
        disabled={
          !canOpen ||
          !competition.hasSolution ||
          awaitingPrizeApproval(competition) ||
          open.isPending
        }
        title={
          !competition.hasSolution
            ? "Needs an answer key"
            : awaitingPrizeApproval(competition)
              ? "The prize money needs approval (Prize Approvals)"
              : canOpen
                ? undefined
                : "Needs a future end date"
        }
        onClick={() => open.mutate({ competitionId })}
      >
        Open to entries
      </Button>,
    );
  }
  if (canManage && competition.status === "open") {
    actions.push(
      <Button key="close" size="sm" variant="destructive" onClick={() => setDialog("close")}>
        Close competition
      </Button>,
    );
  }

  return (
    <DetailPage parent={PARENT} name={competition.title}>
      <RecordHeader
        media={<RecordMedia icon={Trophy} />}
        title={competition.title}
        subtitle={competition.summary || undefined}
        badges={
          <>
            <Badge
              appearance={competition.status === "closed" ? "outline" : "soft"}
              tone={STATUS[competition.status].tone}
            >
              {STATUS[competition.status].label}
            </Badge>
            <DifficultyBadge value={competition.difficulty} />
          </>
        }
        actions={actions.length > 0 && actions}
      />
      {competition.prize?.kind === "cash" && isDraft && competition.prizeApproval && (
        <Notice
          title={
            {
              notNeeded: "Prize money approval",
              pending: "Prize money waiting for approval",
              approved: "Prize money approved",
              rejected: "Prize money not approved",
            }[competition.prizeApproval.status]
          }
          body={
            competition.prizeApproval.note ??
            (competition.prizeApproval.status === "approved"
              ? "It can open once it has an answer key and a future end date."
              : "A platform admin with arena:prizes:approve decides on Prize Approvals.")
          }
        />
      )}
      {isDraft && !competition.hasSolution && (
        <Notice
          title="No answer key yet"
          body="Entries can't be scored until the answer key is uploaded."
        />
      )}

      <DetailTabs
        tabs={[
          {
            value: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            content: <CompetitionOverview competition={competition} />,
          },
          {
            value: "entries",
            label: "Entries",
            icon: Users,
            count: entries?.participantCount,
            hidden: !live,
            content: (
              <Entries
                entries={entries?.entries ?? []}
                totals={entries}
                loading={entriesLoading}
                higherIsBetter={HIGHER_IS_BETTER[competition.metric]}
              />
            ),
          },
          {
            value: "leaderboard",
            label: "Leaderboard",
            icon: Trophy,
            hidden: !live,
            content: (
              <InfoCard title="Leaderboard" icon={Trophy}>
                <LeaderboardTable
                  entries={board?.entries ?? []}
                  empty="No scored submissions yet."
                />
              </InfoCard>
            ),
          },
          {
            value: "grading",
            label: "Grading",
            icon: ClipboardCheck,
            hidden: competition.status !== "closed",
            content: <GradingSection competitionId={competition.id} canManage={canManage} />,
          },
        ]}
      />

      {dialog === "edit" && <EditDialog competition={competition} onDone={() => setDialog(null)} />}
      {dialog === "key" && (
        <AnswerKeyDialog competition={competition} onDone={() => setDialog(null)} />
      )}
      {dialog === "close" && (
        <CloseDialog competition={competition} onDone={() => setDialog(null)} />
      )}
      {dialog === "delete" && (
        <ConfirmDestructive
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title={`Delete ${competition.title}?`}
          description={
            isDraft
              ? "The draft is removed for good. Nobody has seen it yet, so nothing else changes."
              : "It's removed for good. Nobody has submitted yet; everyone who joined is notified."
          }
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(undefined, { onSuccess: () => router.replace("/competitions") })
          }
        />
      )}
    </DetailPage>
  );
}

/** How it is scored and rewarded, and every date it has passed. */
const CompetitionOverview = ({ competition }: { competition: Competition }) => (
  <div className="grid gap-6 lg:grid-cols-2">
    <InfoCard title="Rules">
      <PropertyList
        items={[
          {
            label: "Scoring",
            value: `${METRIC_LABEL[competition.metric]}, ${
              HIGHER_IS_BETTER[competition.metric] ? "higher is better" : "lower is better"
            }`,
          },
          { label: "Submissions per day", value: String(competition.maxSubmissionsPerDay) },
          { label: "Prize", value: <PrizeSummary prize={competition.prize} /> },
          { label: "Grading", value: <GradingSummary grading={competition.grading} /> },
          { label: "Answer key", value: competition.hasSolution ? "Uploaded" : "Not uploaded" },
          ...(competition.publicSharePercent != null
            ? [
                {
                  label: "Live leaderboard",
                  value: `${competition.publicSharePercent}% of the answer key`,
                },
              ]
            : []),
          ...(competition.requiresCode !== undefined
            ? [{ label: "Needs a code to join", value: competition.requiresCode ? "Yes" : "No" }]
            : []),
          {
            label: "Web address",
            value: <span className="mono-data text-xs">{competition.slug}</span>,
          },
        ]}
      />
    </InfoCard>
    <InfoCard title="Dates" className="self-start">
      <PropertyList
        items={[
          { label: "Created", value: formatDateTime(competition.createdAt) },
          {
            label: "Starts",
            value: formatDateTime(competition.startsAt) ?? "When opened",
          },
          { label: "Opened", value: formatDateTime(competition.openedAt) ?? "Not yet" },
          { label: "Ends", value: formatDateTime(competition.endsAt) ?? "Not set" },
          { label: "Closed", value: formatDateTime(competition.closedAt) ?? "Not yet" },
          {
            label: "Results published",
            value: formatDateTime(competition.resultsPublishedAt) ?? "Not yet",
          },
          { label: "Last changed", value: formatDateTime(competition.updatedAt) },
        ]}
      />
    </InfoCard>
  </div>
);

const Entries = ({
  entries,
  totals,
  loading,
  higherIsBetter,
}: {
  entries: CompetitionEntry[];
  totals?: {
    participantCount: number;
    scoredCount: number;
    pendingCount: number;
    failedCount: number;
  };
  loading: boolean;
  higherIsBetter: boolean;
}) => {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const router = useRouter();
  const canSeeUsers = useStaffPermission("users:accounts:view");

  const columns = useMemo(
    () =>
      createColumns<CompetitionEntry>({
        columns: [
          {
            id: "participant",
            header: "Participant",
            accessorFn: (e) => e.displayName || "Unknown user",
            cell: ({ row }) => (
              <span className="text-foreground font-medium">
                {row.original.displayName || "Unknown user"}
              </span>
            ),
          },
          { id: "submissions", header: "Submissions", accessorFn: (e) => e.submissionCount },
          {
            id: "state",
            header: "State",
            enableSorting: false,
            cell: ({ row }) => {
              const e = row.original;
              if (e.submissionCount === 0) {
                return <span className="text-muted-foreground">Nothing submitted yet</span>;
              }
              return (
                <span className="flex flex-wrap gap-1.5">
                  {e.scoredCount > 0 && (
                    <Badge appearance="soft" tone="success">
                      {e.scoredCount} scored
                    </Badge>
                  )}
                  {e.pendingCount > 0 && (
                    <Badge appearance="soft" tone="neutral">
                      {e.pendingCount} waiting
                    </Badge>
                  )}
                  {e.failedCount > 0 && (
                    <Badge appearance="soft" tone="danger">
                      {e.failedCount} failed
                    </Badge>
                  )}
                </span>
              );
            },
          },
          {
            id: "best",
            header: "Best score",
            accessorFn: (e) => (e.bestScore == null ? null : Number(e.bestScore)),
            cell: ({ row }) => (
              <span className="mono-data tabular-nums">{row.original.bestScore ?? "—"}</span>
            ),
          },
          {
            id: "last",
            header: "Last submitted",
            accessorFn: (e) => e.lastSubmittedAt,
            cell: ({ row }) =>
              row.original.lastSubmittedAt ? formatDate(row.original.lastSubmittedAt) : "—",
          },
          {
            id: "joined",
            header: "Joined",
            accessorFn: (e) => e.joinedAt,
            cell: ({ row }) => formatDate(row.original.joinedAt),
          },
        ] satisfies Column<CompetitionEntry>[],
        // Their page needs users:accounts:view.
        onRowClick: canSeeUsers ? (row) => router.push(`/users/${row.original.userId}`) : undefined,
      }),
    [canSeeUsers, router],
  );

  return (
    <section className="border-border bg-card space-y-4 rounded-xs border p-5">
      <div>
        <h2 className="text-foreground text-sm font-medium">Entries</h2>
        <p className="text-muted-foreground mt-0.5 text-sm">
          Best score is the {higherIsBetter ? "highest" : "lowest"}.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Participants" value={totals?.participantCount ?? 0} icon={Users} />
        <StatCard label="Scored" value={totals?.scoredCount ?? 0} icon={CheckCircle2} />
        <StatCard label="Waiting to be scored" value={totals?.pendingCount ?? 0} icon={Clock} />
        <StatCard label="Couldn't be scored" value={totals?.failedCount ?? 0} icon={XCircle} />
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
          empty={{
            title: "Nobody has joined yet",
            description: "Entries appear here as learners join and submit.",
          }}
        />
      )}
    </section>
  );
};

const METRICS = Object.keys(METRIC_LABEL) as Metric[];

const EditDialog = ({ competition, onDone }: { competition: Competition; onDone: () => void }) => {
  const update = useUpdateCompetition(competition.id);
  const [title, setTitle] = useState(competition.title);
  const [summary, setSummary] = useState(competition.summary);
  const [metric, setMetric] = useState<Metric>(competition.metric);
  const [startsAt, setStartsAt] = useState(toLocalInput(competition.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(competition.endsAt));
  const [maxPerDay, setMaxPerDay] = useState(competition.maxSubmissionsPerDay);
  const [prize, setPrize] = useState(() => prizeDraftFrom(competition.prize));
  const prizeLocked = competition.status !== "draft";
  const [grading, setGrading] = useState<CompetitionGrading>(
    competition.grading ?? DEFAULT_GRADING,
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(asDifficulty(competition.difficulty));

  const timelineBad = !!startsAt && !!endsAt && new Date(endsAt) <= new Date(startsAt);
  const valid =
    title.trim().length > 0 &&
    !timelineBad &&
    maxPerDay >= 1 &&
    (prizeLocked || !prizeDraftProblem(prize)) &&
    !gradingProblem(grading);

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit competition</DialogTitle>
          <DialogDescription>You can change a competition until it opens.</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-4 overflow-y-auto md:grid-cols-2">
          <div className="md:col-span-2">
            <Field label="Title" htmlFor="c-title">
              <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Summary" htmlFor="c-summary">
              <Textarea
                id="c-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Scoring" htmlFor="competition-metric">
              <Select value={metric} onValueChange={(v) => setMetric(v as Metric)}>
                <SelectTrigger className="w-full" id="competition-metric">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METRICS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {METRIC_LABEL[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Difficulty" htmlFor="c-difficulty">
            <DifficultySelect id="c-difficulty" value={difficulty} onChange={setDifficulty} />
          </Field>
          <Field label="Starts (empty = when opened)" htmlFor="c-starts">
            <Input
              id="c-starts"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </Field>
          <Field label={timelineBad ? "Ends (must be after the start)" : "Ends"} htmlFor="c-ends">
            <Input
              id="c-ends"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </Field>
          <Field label="Submissions per day" htmlFor="c-cap">
            <Input
              id="c-cap"
              type="number"
              min={1}
              value={maxPerDay}
              onChange={(e) => setMaxPerDay(Number(e.target.value))}
            />
          </Field>
          <Field label="Prize" span="full">
            {prizeLocked ? (
              <p className="text-muted-foreground text-sm">
                The prize can&apos;t change once the competition is open.
              </p>
            ) : (
              <PrizeFields value={prize} onChange={setPrize} idPrefix="e-prize" />
            )}
          </Field>
          <Field label="Grading" span="full">
            <GradingFields value={grading} onChange={setGrading} idPrefix="e-grading" />
          </Field>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            disabled={!valid || update.isPending}
            onClick={() =>
              update.mutate(
                {
                  title: title.trim(),
                  summary: summary.trim(),
                  metric,
                  startsAt: startsAt ? new Date(startsAt).toISOString() : null,
                  endsAt: endsAt ? new Date(endsAt).toISOString() : null,
                  maxSubmissionsPerDay: maxPerDay,
                  ...(prizeLocked ? {} : { prize: prizeInputFrom(prize) }),
                  grading,
                  difficulty,
                },
                { onSuccess: onDone },
              )
            }
          >
            {update.isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Grading after the close: the parts of every grade, or staff's own grades when manual. */
const GradingSection = ({
  competitionId,
  canManage,
}: {
  competitionId: string;
  canManage: boolean;
}) => {
  const { data } = useStaffCompetitionGrades(competitionId, true);
  const setGrade = useSetManualGrade(competitionId);
  const publish = usePublishResults(competitionId);
  return (
    <section className="space-y-3">
      <h2 className="text-foreground text-sm font-medium">Grading</h2>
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
    </section>
  );
};
