"use client";

import { MoreHorizontal, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@datarango/ui";

import { Field } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  HIGHER_IS_BETTER,
  METRIC_LABEL,
  putToTicket,
  useCloseCompetition,
  useCompleteSolutionUpload,
  useCreateSolutionUpload,
  useOpenCompetition,
  useStaffCompetitions,
  type Competition,
} from "@/hooks/arena";

/** Datarango's own competitions, open to every learner once opened. */
export default function CompetitionsPage() {
  const canView = useStaffPermission("arena:competitions:view");
  const canManage = useStaffPermission("arena:competitions:manage");
  const { data, isLoading } = useStaffCompetitions(canView);
  const [closing, setClosing] = useState<Competition | null>(null);
  const [answerKey, setAnswerKey] = useState<Competition | null>(null);

  if (!canView) {
    return (
      <PageLayout title="Competitions">
        <Notice
          title="You can't see competitions"
          body="This needs the arena:competitions:view permission."
        />
      </PageLayout>
    );
  }

  const competitions = data?.competitions ?? [];

  return (
    <PageLayout
      title="Competitions"
      subtitle="Datarango's public competitions, on platform datasets. Each starts as a draft: add its answer key, then open it."
      count={data?.total}
      actions={
        canManage
          ? [
              <Button key="new" asChild>
                <Link href="/competitions/new">New competition</Link>
              </Button>,
            ]
          : []
      }
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : competitions.length === 0 ? (
        <Notice
          icon={<Trophy className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No competitions yet"
          body="Publish a dataset first, then create a competition on it."
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">Competition</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Scoring</TableHead>
                <TableHead>Ends</TableHead>
                <TableHead>Rewards</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {competitions.map((c) => (
                <Row
                  key={c.id}
                  competition={c}
                  canManage={canManage}
                  onClose={() => setClosing(c)}
                  onAnswerKey={() => setAnswerKey(c)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {closing && <CloseDialog competition={closing} onDone={() => setClosing(null)} />}
      {answerKey && <AnswerKeyDialog competition={answerKey} onDone={() => setAnswerKey(null)} />}
    </PageLayout>
  );
}

const STATUS: Record<Competition["status"], { label: string; tone: "success" | "neutral" }> = {
  draft: { label: "Draft", tone: "neutral" },
  open: { label: "Open", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

const Row = ({
  competition: c,
  canManage,
  onClose,
  onAnswerKey,
}: {
  competition: Competition;
  canManage: boolean;
  onClose: () => void;
  onAnswerKey: () => void;
}) => {
  const open = useOpenCompetition();
  const canOpen = c.status === "draft" && !!c.endsAt && new Date(c.endsAt) > new Date();

  return (
    <TableRow>
      <TableCell>
        <p className="text-ink font-medium">{c.title}</p>
        <p className="text-muted-foreground mono-data text-xs">{c.slug}</p>
      </TableCell>
      <TableCell>
        <Badge appearance={c.status === "closed" ? "outline" : "soft"} tone={STATUS[c.status].tone}>
          {STATUS[c.status].label}
        </Badge>
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        <span className="text-ink">{METRIC_LABEL[c.metric]}</span>
        <span className="text-muted-foreground block">
          {HIGHER_IS_BETTER[c.metric] ? "Higher is better" : "Lower is better"}
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">
        {c.endsAt ? formatDate(c.endsAt) : "Not set"}
      </TableCell>
      <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
        {c.tokenRewardTotal > 0
          ? `${c.tokenRewardTotal.toLocaleString("en-US")} tokens, top ${c.tokenRewardPlacements}`
          : "None"}
      </TableCell>
      <TableCell className="text-right">
        {canManage && c.status !== "closed" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${c.title}`}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {c.status === "draft" && (
                <>
                  <DropdownMenuItem onSelect={onAnswerKey}>Upload answer key…</DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!canOpen || open.isPending}
                    onSelect={() => open.mutate({ competitionId: c.id })}
                  >
                    {canOpen ? "Open to entries" : "Open (needs a future end date)"}
                  </DropdownMenuItem>
                </>
              )}
              {c.status === "open" && (
                <DropdownMenuItem variant="destructive" onSelect={onClose}>
                  Close competition
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>
    </TableRow>
  );
};

/** Closing is final: entries stop and the leaderboard becomes the record. */
const CloseDialog = ({ competition, onDone }: { competition: Competition; onDone: () => void }) => {
  const close = useCloseCompetition();
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close {competition.title}?</DialogTitle>
          <DialogDescription>
            Entries stop and the leaderboard becomes final. A closed competition can&apos;t reopen.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Keep it open</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={close.isPending}
            onClick={() => close.mutate({ competitionId: competition.id }, { onSuccess: onDone })}
          >
            {close.isPending ? "Closing…" : "Close competition"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/**
 * The hidden answer key entries are scored against: a CSV with an id column
 * and the true target. It's never downloadable by anyone.
 */
const AnswerKeyDialog = ({
  competition,
  onDone,
}: {
  competition: Competition;
  onDone: () => void;
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [idColumn, setIdColumn] = useState("id");
  const [targetColumn, setTargetColumn] = useState("target");
  const [busy, setBusy] = useState(false);
  const createUpload = useCreateSolutionUpload();
  const complete = useCompleteSolutionUpload();

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const ticket = await createUpload.mutateAsync({ competitionId: competition.id });
      await putToTicket(ticket, file);
      await complete.mutateAsync({
        competitionId: competition.id,
        idColumn: idColumn.trim(),
        targetColumn: targetColumn.trim(),
      });
      onDone();
    } catch (error) {
      if (error instanceof Error && !("problem" in error)) toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Answer key for {competition.title}</DialogTitle>
          <DialogDescription>
            A CSV with one row per test example: its id and the true value. Entries are scored
            against it; nobody can download it.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="CSV file" htmlFor="key-file">
            <Input
              id="key-file"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="Id column" htmlFor="key-id">
            <Input id="key-id" value={idColumn} onChange={(e) => setIdColumn(e.target.value)} />
          </Field>
          <Field label="Target column" htmlFor="key-target">
            <Input
              id="key-target"
              value={targetColumn}
              onChange={(e) => setTargetColumn(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            disabled={busy || !file || !idColumn.trim() || !targetColumn.trim()}
            onClick={() => void save()}
          >
            {busy ? "Uploading…" : "Save answer key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
