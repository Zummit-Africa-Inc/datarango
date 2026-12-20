"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

import {
  Badge,
  Button,
  ConfirmDestructive,
  DataTable,
  Label,
  PageLayout,
  Skeleton,
  Textarea,
  cn,
  createColumns,
  type Column,
} from "@datarango/ui";

import {
  useDecide,
  useReviewDetail,
  type ProctoringOutcome,
  type ReviewDecision,
  type ReviewScope,
  type TimelineEntry,
} from "../hooks/proctoring";

const OUTCOMES: ProctoringOutcome[] = ["clean", "flagged", "excused", "invalidated"];
const MIN_RATIONALE = 10;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * One proctored attempt: what was noted and when, any appeal, past decisions,
 * and the decision form. Every outcome needs a reason the learner will read.
 */
export function ProctoringDecisionPage({
  scope,
  sessionId,
}: {
  scope: ReviewScope;
  sessionId: string;
}) {
  const t = useTranslations("courseBuilder.proctoringReview");
  const format = useFormatter();
  const { data, isLoading } = useReviewDetail(scope, sessionId);
  const decide = useDecide(scope, sessionId);
  const [outcome, setOutcome] = useState<ProctoringOutcome | null>(null);
  const [rationale, setRationale] = useState("");
  const [confirmingInvalidate, setConfirmingInvalidate] = useState(false);

  const timelineColumns = useMemo(
    () =>
      createColumns<TimelineEntry>({
        columns: [
          {
            id: "at",
            header: t("columns.at"),
            cell: ({ row }) => (
              <span className="text-muted-foreground font-mono text-xs tabular-nums">
                {clock(row.original.atSecond)}
              </span>
            ),
          },
          {
            id: "event",
            header: t("columns.event"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-sm">{t(`codes.${row.original.code}`)}</p>
                {row.original.detail && (
                  <p className="text-muted-foreground truncate text-xs">{row.original.detail}</p>
                )}
              </div>
            ),
          },
          {
            id: "severity",
            header: t("columns.severity"),
            cell: ({ row }) => (
              <Badge variant={row.original.severity === "high" ? "destructive" : "outline"}>
                {t(`severity.${row.original.severity}`)}
              </Badge>
            ),
          },
          {
            id: "source",
            header: t("columns.source"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {t(`source.${row.original.source}`)}
              </span>
            ),
          },
        ] satisfies Column<TimelineEntry>[],
      }),
    [t],
  );

  const decisionColumns = useMemo(
    () =>
      createColumns<ReviewDecision>({
        columns: [
          {
            id: "outcome",
            header: t("columns.outcome"),
            cell: ({ row }) => (
              <span className="font-medium">{t(`outcome.${row.original.outcome}`)}</span>
            ),
          },
          {
            id: "reason",
            header: t("columns.reason"),
            cell: ({ row }) => (
              <p className="text-muted-foreground text-sm break-words whitespace-pre-wrap">
                {row.original.rationale}
              </p>
            ),
          },
          {
            id: "decided",
            header: t("columns.decided"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {format.dateTime(new Date(row.original.decidedAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            ),
          },
        ] satisfies Column<ReviewDecision>[],
      }),
    [t, format],
  );

  const back = (
    <Link
      href="/proctoring"
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft className="size-4" />
      {t("back")}
    </Link>
  );

  if (isLoading || !data) {
    return (
      <PageLayout title={t("title")}>
        {back}
        <Skeleton skeleton="list" count={4} />
      </PageLayout>
    );
  }

  const { session } = data;

  return (
    <PageLayout title={session.title} subtitle={t("learner", { id: session.userId.slice(0, 8) })}>
      {back}

      <div className="border-border bg-card flex flex-wrap items-center gap-3 rounded-xs border px-4 py-3 text-sm">
        <Badge variant="secondary">
          {session.reviewState === "decided" && session.outcome
            ? t(`outcome.${session.outcome}`)
            : t(`state.${session.reviewState}`)}
        </Badge>
        <span className="text-muted-foreground">
          {t("started", {
            date: format.dateTime(new Date(session.startedAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </span>
        <span className="text-muted-foreground">{t("noted", { count: session.violations })}</span>
      </div>

      {data.appealReason && (
        <div className="border-border bg-card space-y-1 rounded-xs border p-4">
          <p className="text-sm font-medium">{t("appealReason")}</p>
          <p className="text-sm break-words whitespace-pre-wrap">{data.appealReason}</p>
        </div>
      )}

      <section className="space-y-2">
        <h2 className="text-muted-foreground text-xs font-medium uppercase">{t("timeline")}</h2>
        <DataTable
          columns={timelineColumns}
          data={data.timeline}
          total={data.timeline.length}
          pageSize={Math.max(data.timeline.length, 1)}
          onPageChange={() => undefined}
          showPageSizeChange={false}
          empty={{ title: t("nothingNoted") }}
        />
      </section>

      {data.decisions.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-muted-foreground text-xs font-medium uppercase">{t("decisions")}</h2>
          <DataTable
            columns={decisionColumns}
            data={data.decisions}
            total={data.decisions.length}
            pageSize={Math.max(data.decisions.length, 1)}
            onPageChange={() => undefined}
            showPageSizeChange={false}
          />
        </section>
      )}

      {data.canDecide && (
        <form
          className="border-border bg-card space-y-4 rounded-xs border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (outcome === "invalidated") setConfirmingInvalidate(true);
            else if (outcome) decide.mutate({ outcome, rationale: rationale.trim() });
          }}
        >
          <p className="text-sm font-medium">
            {session.reviewState === "appealed" ? t("decideAppeal") : t("decide")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t("decide")}>
            {OUTCOMES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={outcome === value}
                onClick={() => setOutcome(value)}
                className={cn(
                  "border-border rounded-xs border p-3 text-left text-sm transition-colors",
                  outcome === value ? "border-primary bg-muted" : "hover:border-primary/40",
                )}
              >
                <p className="font-medium">{t(`outcome.${value}`)}</p>
                <p className="text-muted-foreground mt-0.5 text-xs">{t(`outcomeHint.${value}`)}</p>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="proctoring-rationale">{t("rationale")}</Label>
            <Textarea
              id="proctoring-rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              maxLength={4000}
              rows={4}
            />
            <p className="text-muted-foreground text-xs">{t("rationaleHint")}</p>
          </div>
          <Button
            type="submit"
            disabled={!outcome || rationale.trim().length < MIN_RATIONALE || decide.isPending}
          >
            {decide.isPending ? t("saving") : t("record")}
          </Button>
        </form>
      )}
      {/* Voiding a result is destructive, so it is held to confirm; outside the form. */}
      <ConfirmDestructive
        open={confirmingInvalidate}
        onOpenChange={setConfirmingInvalidate}
        title={t("invalidateTitle")}
        description={t("outcomeHint.invalidated")}
        confirmLabel={t("holdToInvalidate")}
        pending={decide.isPending}
        onConfirm={() =>
          decide.mutate(
            { outcome: "invalidated", rationale: rationale.trim() },
            { onSuccess: () => setConfirmingInvalidate(false) },
          )
        }
      />
    </PageLayout>
  );
}
