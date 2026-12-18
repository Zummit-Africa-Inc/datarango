"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { Check, FileCode2, Loader2 } from "lucide-react";

import { cn } from "../../lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import type { GradingMode, GradingWeights } from "./competition-prize";

export type GradingStage = "running" | "scoring" | "reviewing" | "grading" | "publishing" | "final";

/** One graded entry as arena's `grades` RPC returns it. */
export interface GradedEntry {
  userId: string;
  displayName: string;
  submissionId: string;
  metricScore: string;
  submittedAt: string;
  codeFileName: string | null;
  /** A short-lived link to the entry's code. */
  codeUrl: string | null;
  readability: number | null;
  readabilityNotes: string | null;
  manualGrade: number | null;
  manualNote: string | null;
  metricPoints: number | null;
  speedPoints: number | null;
  grade: number | null;
  finalRank: number | null;
}

export interface CompetitionGrades {
  mode: GradingMode;
  weights: GradingWeights;
  stage: GradingStage;
  resultsPublishedAt: string | null;
  entries: GradedEntry[];
}

const STAGE_TONE: Record<GradingStage, "neutral" | "info" | "warning" | "success"> = {
  running: "neutral",
  scoring: "info",
  reviewing: "info",
  grading: "warning",
  publishing: "info",
  final: "success",
};

/**
 * The organizer's view of grading after the close: every entrant's graded
 * entry with its parts and code, a grade box per row when grading is manual,
 * and the button that publishes the results.
 */
export const CompetitionGradesPanel = ({
  grades,
  canManage,
  onGrade,
  onPublish,
  publishing,
}: {
  grades: CompetitionGrades;
  canManage: boolean;
  onGrade: (userId: string, grade: number, note: string) => Promise<unknown>;
  onPublish: () => void;
  publishing: boolean;
}) => {
  const t = useTranslations("competitionGrades");
  const format = useFormatter();
  const manual = grades.mode === "manual";
  const editable = manual && canManage && grades.stage === "grading";
  const ungraded = grades.entries.filter((e) => e.manualGrade == null).length;
  const pts = (v: number | null) =>
    v == null ? "—" : format.number(v, { maximumFractionDigits: 1 });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={STAGE_TONE[grades.stage]} appearance="soft">
          {t(`stage.${grades.stage}`)}
        </Badge>
        <p className="text-muted-foreground flex-1 text-sm">{t(`stageHint.${grades.stage}`)}</p>
        {editable && (
          <Button disabled={publishing || ungraded > 0} onClick={onPublish}>
            {publishing && <Loader2 className="size-3.5 animate-spin" />}
            {ungraded > 0 ? t("publishBlocked", { count: ungraded }) : t("publish")}
          </Button>
        )}
      </div>

      {grades.entries.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      ) : (
        <div className="border-hairline overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">{t("rank")}</TableHead>
                <TableHead>{t("entrant")}</TableHead>
                <TableHead className="text-right">{t("score")}</TableHead>
                {!manual && (
                  <>
                    <TableHead className="text-right">{t("metricPoints")}</TableHead>
                    <TableHead className="text-right">{t("speedPoints")}</TableHead>
                    {grades.weights.readability > 0 && (
                      <TableHead className="min-w-56">{t("readability")}</TableHead>
                    )}
                  </>
                )}
                {manual && <TableHead className="min-w-72">{t("manualGrade")}</TableHead>}
                <TableHead className="text-right">{t("grade")}</TableHead>
                <TableHead>{t("code")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grades.entries.map((e) => (
                <TableRow key={e.userId}>
                  <TableCell className="font-mono">{e.finalRank ?? "—"}</TableCell>
                  <TableCell className="text-ink">
                    {e.displayName || e.userId.slice(0, 8)}
                  </TableCell>
                  <TableCell className="text-right font-mono">{e.metricScore}</TableCell>
                  {!manual && (
                    <>
                      <TableCell className="text-right font-mono">{pts(e.metricPoints)}</TableCell>
                      <TableCell className="text-right font-mono">{pts(e.speedPoints)}</TableCell>
                      {grades.weights.readability > 0 && (
                        <TableCell className="text-sm">
                          {e.readability == null ? (
                            <span className="text-muted-foreground">{t("pendingReview")}</span>
                          ) : (
                            <>
                              <span className="font-mono">{e.readability}</span>
                              {e.readabilityNotes && (
                                <span className="text-muted-foreground block text-xs">
                                  {e.readabilityNotes}
                                </span>
                              )}
                            </>
                          )}
                        </TableCell>
                      )}
                    </>
                  )}
                  {manual && (
                    <TableCell>
                      {editable ? (
                        <ManualGradeEditor entry={e} onGrade={onGrade} />
                      ) : (
                        <span className="text-sm">
                          <span className="font-mono">{pts(e.manualGrade)}</span>
                          {e.manualNote && (
                            <span className="text-muted-foreground block text-xs">
                              {e.manualNote}
                            </span>
                          )}
                        </span>
                      )}
                    </TableCell>
                  )}
                  <TableCell className="text-right font-mono font-medium">{pts(e.grade)}</TableCell>
                  <TableCell>
                    {e.codeUrl ? (
                      <a
                        href={e.codeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary inline-flex items-center gap-1 text-sm hover:underline"
                      >
                        <FileCode2 className="size-3.5" />
                        <span className="max-w-32 truncate">{e.codeFileName}</span>
                      </a>
                    ) : (
                      <span className="text-muted-foreground text-sm">{t("noCode")}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

const ManualGradeEditor = ({
  entry,
  onGrade,
}: {
  entry: GradedEntry;
  onGrade: (userId: string, grade: number, note: string) => Promise<unknown>;
}) => {
  const t = useTranslations("competitionGrades");
  const [grade, setGrade] = useState(entry.manualGrade?.toString() ?? "");
  const [note, setNote] = useState(entry.manualNote ?? "");
  const [saving, setSaving] = useState(false);
  const value = Number(grade);
  const valid = grade.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= 100;
  const changed = value !== entry.manualGrade || note !== (entry.manualNote ?? "");

  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!valid) return;
        setSaving(true);
        try {
          await onGrade(entry.userId, value, note);
        } finally {
          setSaving(false);
        }
      }}
    >
      <Input
        aria-label={t("gradeFor", { name: entry.displayName })}
        type="number"
        min={0}
        max={100}
        step="0.5"
        className={cn("h-8 w-20", grade && !valid && "border-destructive")}
        value={grade}
        onChange={(ev) => setGrade(ev.target.value)}
      />
      <Input
        aria-label={t("noteFor", { name: entry.displayName })}
        placeholder={t("notePlaceholder")}
        className="h-8 min-w-32 flex-1"
        value={note}
        onChange={(ev) => setNote(ev.target.value)}
      />
      <Button
        size="icon-xs"
        variant={changed ? "default" : "ghost"}
        type="submit"
        aria-label={t("save")}
        disabled={!valid || saving || !changed}
      >
        {saving ? <Loader2 className="animate-spin" /> : <Check />}
      </Button>
    </form>
  );
};
