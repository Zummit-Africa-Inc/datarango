"use client";

import { ArrowLeft, CheckCircle2, Clock, Users, XCircle } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  asDifficulty,
  Badge,
  CompetitionGradesPanel,
  Button,
  createColumns,
  DataTable,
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
} from "@datarango/ui";

import { AnswerKeyDialog, CloseDialog } from "@/components/competition-dialogs";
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

  const back = (
    <Button key="back" variant="ghost" asChild>
      <Link href="/competitions">
        <ArrowLeft className="size-4" />
        All competitions
      </Link>
    </Button>
  );

  if (!canView) {
    return (
      <PageLayout title="Competition">
        <Notice
          title="You can't see competitions"
          body="This needs the arena:competitions:view permission."
        />
      </PageLayout>
    );
  }

  if (isLoading) {
    return (
      <PageLayout title="Competition">
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!competition) {
    return (
      <PageLayout title="Competition" actions={[back]}>
        <Notice title="Competition not found" body="It may have been deleted." />
      </PageLayout>
    );
  }

  const isDraft = competition.status === "draft";
  // Open competitions stay editable and deletable until the first submission.
  const changeable =
    isDraft || (competition.status === "open" && !!entries && entries.submissionCount === 0);
  const canOpen = isDraft && !!competition.endsAt && new Date(competition.endsAt) > new Date();

  const actions = [back];
  if (canManage && changeable) {
    actions.push(
      <Button key="edit" variant="outline" onClick={() => setDialog("edit")}>
        Edit
      </Button>,
      <Button key="delete" variant="outline" onClick={() => setDialog("delete")}>
        Delete
      </Button>,
    );
  }
  if (canManage && isDraft) {
    actions.push(
      <Button key="key" variant="outline" onClick={() => setDialog("key")}>
        {competition.hasSolution ? "Replace answer key" : "Upload answer key"}
      </Button>,
      <Button
        key="open"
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
      <Button key="close" variant="destructive" onClick={() => setDialog("close")}>
        Close competition
      </Button>,
    );
  }

  return (
    <PageLayout
      title={competition.title}
      subtitle={competition.summary || undefined}
      actions={actions}
    >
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
      <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
        <Badge
          appearance={competition.status === "closed" ? "outline" : "soft"}
          tone={STATUS[competition.status].tone}
        >
          {STATUS[competition.status].label}
        </Badge>
        <span className="mono-data">{competition.slug}</span>
      </div>

      {isDraft && !competition.hasSolution && (
        <Notice
          title="No answer key yet"
          body="Entries can't be scored until the answer key is uploaded."
        />
      )}

      <section className="border-hairline bg-card rounded-xs border p-5">
        <h2 className="text-ink mb-3 text-sm font-medium">Details</h2>
        <PropertyList
          items={[
            {
              label: "Scoring",
              value: `${METRIC_LABEL[competition.metric]} · ${
                HIGHER_IS_BETTER[competition.metric] ? "higher is better" : "lower is better"
              }`,
            },
            {
              label: "Starts",
              value: competition.startsAt ? formatDate(competition.startsAt) : "When opened",
            },
            {
              label: "Ends",
              value: competition.endsAt ? formatDate(competition.endsAt) : undefined,
            },
            { label: "Submissions per day", value: String(competition.maxSubmissionsPerDay) },
            { label: "Difficulty", value: <DifficultyBadge value={competition.difficulty} /> },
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
          ]}
        />
      </section>

      {live && (
        <Entries
          entries={entries?.entries ?? []}
          totals={entries}
          loading={entriesLoading}
          higherIsBetter={HIGHER_IS_BETTER[competition.metric]}
        />
      )}

      {live && (
        <section className="border-hairline bg-card rounded-xs border p-5">
          <h2 className="text-ink mb-3 text-sm font-medium">Leaderboard</h2>
          {(board?.entries ?? []).length === 0 ? (
            <p className="text-muted-foreground text-sm">No scored submissions yet.</p>
          ) : (
            <ol className="divide-hairline divide-y text-sm">
              {board!.entries.map((e, i) => (
                <li key={e.userId} className="flex items-center justify-between py-2">
                  <span className="text-ink">
                    <span className="text-muted-foreground me-3 tabular-nums">{i + 1}</span>
                    {e.displayName || e.userId.slice(0, 8)}
                  </span>
                  <span className="mono-data tabular-nums">{e.score}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {competition.status === "closed" && (
        <GradingSection competitionId={competition.id} canManage={canManage} />
      )}

      {dialog === "edit" && <EditDialog competition={competition} onDone={() => setDialog(null)} />}
      {dialog === "key" && (
        <AnswerKeyDialog competition={competition} onDone={() => setDialog(null)} />
      )}
      {dialog === "close" && (
        <CloseDialog competition={competition} onDone={() => setDialog(null)} />
      )}
      {dialog === "delete" && (
        <Dialog open onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Delete {competition.title}?</DialogTitle>
              <DialogDescription>
                {isDraft
                  ? "The draft is removed for good. Nobody has seen it yet, so nothing else changes."
                  : "It's removed for good. Nobody has submitted yet; everyone who joined is notified."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button
                variant="destructive"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(undefined, { onSuccess: () => router.replace("/competitions") })
                }
              >
                {remove.isPending ? "Deleting…" : "Delete"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </PageLayout>
  );
}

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

  const columns = useMemo(
    () =>
      createColumns<CompetitionEntry>({
        columns: [
          {
            id: "participant",
            header: "Participant",
            accessorFn: (e) => e.displayName || e.userId.slice(0, 8),
            cell: ({ row }) => (
              <span className="text-ink font-medium">
                {row.original.displayName || row.original.userId.slice(0, 8)}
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
      }),
    [],
  );

  return (
    <section className="border-hairline bg-card space-y-4 rounded-xs border p-5">
      <div>
        <h2 className="text-ink text-sm font-medium">Entries</h2>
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
            <Field label="Scoring">
              <Select value={metric} onValueChange={(v) => setMetric(v as Metric)}>
                <SelectTrigger className="w-full">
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
      <h2 className="text-ink text-sm font-medium">Grading</h2>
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
