"use client";

import { MoreHorizontal, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PageLayout,
  PrizeShort,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { AnswerKeyDialog, CloseDialog } from "@/components/competition-dialogs";
import { Notice, formatDate } from "@/components/people-ui";
import {
  awaitingPrizeApproval,
  HIGHER_IS_BETTER,
  METRIC_LABEL,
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
      actions={[
        <ExportButton
          key="export"
          path="/staff/arena/competitions"
          name="competitions"
          disabled={!data?.total}
        />,
        ...(canManage
          ? [
              <Button key="new" asChild>
                <Link href="/competitions/new">New competition</Link>
              </Button>,
            ]
          : []),
      ]}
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
  const canOpen =
    c.status === "draft" &&
    !!c.hasSolution &&
    !!c.endsAt &&
    new Date(c.endsAt) > new Date() &&
    !awaitingPrizeApproval(c);

  return (
    <TableRow>
      <TableCell>
        <Link href={`/competitions/${c.id}`} className="text-ink font-medium hover:underline">
          {c.title}
        </Link>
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
        <PrizeShort prize={c.prize} />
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
                    {canOpen
                      ? "Open to entries"
                      : !c.hasSolution
                        ? "Open (needs an answer key)"
                        : awaitingPrizeApproval(c)
                          ? "Open (prize money not approved yet)"
                          : "Open (needs a future end date)"}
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
