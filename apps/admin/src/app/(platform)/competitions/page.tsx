"use client";

import { MoreHorizontal, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PageLayout,
  PrizeShort,
  Skeleton,
  createColumns,
  useClientPage,
  type Column,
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
  const router = useRouter();
  const competitions = useMemo(() => data?.competitions ?? [], [data]);
  const paged = useClientPage(competitions);
  const columns = useMemo(
    () =>
      createColumns<Competition>({
        columns: [
          {
            id: "competition",
            header: "Competition",
            cell: ({ row: { original: c } }) => (
              <div className="min-w-64">
                <p className="text-foreground font-medium">{c.title}</p>
                <p className="text-muted-foreground mono-data text-xs">{c.slug}</p>
              </div>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: c } }) => (
              <Badge
                appearance={c.status === "closed" ? "outline" : "soft"}
                tone={STATUS[c.status].tone}
              >
                {STATUS[c.status].label}
              </Badge>
            ),
          },
          {
            id: "scoring",
            header: "Scoring",
            cell: ({ row: { original: c } }) => (
              <span className="text-xs">
                <span className="text-foreground">{METRIC_LABEL[c.metric]}</span>
                <span className="text-muted-foreground block">
                  {HIGHER_IS_BETTER[c.metric] ? "Higher is better" : "Lower is better"}
                </span>
              </span>
            ),
          },
          {
            id: "ends",
            header: "Ends",
            cell: ({ row: { original: c } }) => (
              <span className="text-muted-foreground">
                {c.endsAt ? formatDate(c.endsAt) : "Not set"}
              </span>
            ),
          },
          {
            id: "rewards",
            header: "Rewards",
            cell: ({ row: { original: c } }) => (
              <span className="text-muted-foreground text-sm">
                <PrizeShort prize={c.prize} />
              </span>
            ),
          },
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            enableSorting: false,
            cell: ({ row: { original: c } }) =>
              canManage && c.status !== "closed" ? (
                <CompetitionActions
                  competition={c}
                  onClose={() => setClosing(c)}
                  onAnswerKey={() => setAnswerKey(c)}
                />
              ) : null,
          },
        ] satisfies Column<Competition>[],
        onRowClick: (row) => router.push(`/competitions/${row.original.id}`),
      }),
    [canManage, router],
  );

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
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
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

/** Answer key, opening and closing. Items say why a competition can't open yet. */
const CompetitionActions = ({
  competition: c,
  onClose,
  onAnswerKey,
}: {
  competition: Competition;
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
    <div className="flex justify-end">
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
    </div>
  );
};
