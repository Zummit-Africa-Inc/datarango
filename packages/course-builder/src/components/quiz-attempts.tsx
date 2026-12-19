"use client";

import { ExternalLink, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";

import {
  Badge,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Skeleton,
  createColumns,
  type Column,
} from "@datarango/ui";

import { useQuizAttempts, type OwnerAttempt, type ViolationCode } from "../hooks/assessment";

/** Codes with a label under courseBuilder.attempts.violations; others show the raw code. */
const VIOLATION_CODES: ViolationCode[] = [
  "fullscreen_exit",
  "tab_hidden",
  "window_blur",
  "copy",
  "paste",
  "extra_display",
  "camera_off",
  "microphone_off",
];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Attempts on this quiz, with what proctoring reported for each. */
export const QuizAttempts = ({ quizId }: { quizId: string }) => {
  const t = useTranslations("courseBuilder.attempts");
  const format = useFormatter();
  const { data, isLoading } = useQuizAttempts(quizId);
  const [report, setReport] = useState<OwnerAttempt | null>(null);
  const attempts = useMemo(() => data?.attempts ?? [], [data]);

  const columns = useMemo(
    () =>
      createColumns<OwnerAttempt>({
        columns: [
          {
            id: "learner",
            header: t("columns.learner"),
            cell: ({ row }) => (
              <span className="text-foreground font-mono text-xs">
                {t("learner", { id: row.original.userId.slice(0, 8) })}
              </span>
            ),
          },
          {
            id: "submitted",
            header: t("columns.submitted"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {row.original.submittedAt
                  ? format.dateTime(new Date(row.original.submittedAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "—"}
              </span>
            ),
          },
          {
            id: "score",
            header: t("columns.score"),
            cell: ({ row }) => <span className="tabular-nums">{row.original.scorePercent}%</span>,
          },
          {
            id: "result",
            header: t("columns.result"),
            cell: ({ row }) =>
              row.original.invalidated ? (
                <Badge variant="destructive">{t("invalidated")}</Badge>
              ) : row.original.proctoringHeld ? (
                <Badge variant="secondary">{t("held")}</Badge>
              ) : (
                <Badge variant={row.original.passed ? "success" : "outline"}>
                  {row.original.passed ? t("passed") : t("notPassed")}
                </Badge>
              ),
          },
          {
            id: "proctoring",
            header: t("columns.proctoring"),
            cell: ({ row }) => {
              const p = row.original.proctoring;
              if (!p) return <span className="text-muted-foreground text-xs">—</span>;
              return p.violations.length > 0 ? (
                <Badge variant="warning" className="gap-1">
                  <ShieldAlert className="size-3" />
                  {t("reports", { count: p.violations.length })}
                  {p.truncated && "+"}
                </Badge>
              ) : (
                <Badge variant="outline">{t("clean")}</Badge>
              );
            },
          },
        ] satisfies Column<OwnerAttempt>[],
        actions: (a) => [
          ...((a.proctoring?.violations.length ?? 0) > 0
            ? [{ label: t("viewReport"), icon: ShieldAlert, onClick: () => setReport(a) }]
            : []),
          ...(a.proctoringSessionId
            ? [
                {
                  label: t("openReview"),
                  icon: ExternalLink,
                  href: `/proctoring/${a.proctoringSessionId}`,
                },
              ]
            : []),
        ],
      }),
    [t, format],
  );

  if (isLoading) return <Skeleton skeleton="table" rows={3} columns={5} />;
  if (attempts.length === 0) return null;

  const flagged = attempts.filter((a) => (a.proctoring?.violations.length ?? 0) > 0).length;
  return (
    <section>
      <h2 className="font-display text-foreground mb-2 text-sm font-medium">
        {t("title")}{" "}
        <span className="text-muted-foreground font-normal">
          {attempts.length}
          {flagged > 0 && ` · ${t("flagged", { count: flagged })}`}
        </span>
      </h2>
      <DataTable
        columns={columns}
        data={attempts}
        total={attempts.length}
        pageSize={Math.max(attempts.length, 1)}
        onPageChange={() => undefined}
        showPageSizeChange={false}
      />

      <Dialog open={!!report} onOpenChange={(open) => !open && setReport(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("reportTitle")}</DialogTitle>
            <DialogDescription>
              {t("disclaimer", { preset: report?.proctoring?.policy.preset ?? "standard" })}
            </DialogDescription>
          </DialogHeader>
          <ol className="text-muted-foreground max-h-80 space-y-1 overflow-y-auto text-sm">
            {(report?.proctoring?.violations ?? []).map((v, i) => (
              <li key={i} className="break-words">
                <span className="text-foreground font-mono">{clock(v.atSecond)}</span>{" "}
                {VIOLATION_CODES.includes(v.code) ? t(`violations.${v.code}`) : v.code}
                {v.detail && <span> · {v.detail}</span>}
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </section>
  );
};
