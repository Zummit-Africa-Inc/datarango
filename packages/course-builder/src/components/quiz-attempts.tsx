"use client";

import { ChevronDown, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { Badge, Skeleton } from "@datarango/ui";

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
  const { data, isLoading } = useQuizAttempts(quizId);
  const attempts = data?.attempts ?? [];
  if (isLoading) return <Skeleton skeleton="list" />;
  if (attempts.length === 0) return null;

  const flagged = attempts.filter((a) => (a.proctoring?.violations.length ?? 0) > 0).length;
  return (
    <section>
      <h2 className="font-heading text-ink mb-2 text-sm font-medium">
        {t("title")}{" "}
        <span className="text-muted-foreground font-normal">
          {attempts.length}
          {flagged > 0 && ` · ${t("flagged", { count: flagged })}`}
        </span>
      </h2>
      <ul className="border-hairline divide-hairline bg-card divide-y rounded-xs border">
        {attempts.map((a) => (
          <AttemptRow key={a.attemptId} attempt={a} />
        ))}
      </ul>
    </section>
  );
};

const AttemptRow = ({ attempt: a }: { attempt: OwnerAttempt }) => {
  const t = useTranslations("courseBuilder.attempts");
  const [open, setOpen] = useState(false);
  const violations = a.proctoring?.violations ?? [];
  return (
    <li className="px-3 py-2 text-sm">
      <button
        type="button"
        className="flex w-full flex-wrap items-center gap-3 text-left"
        onClick={() => setOpen(!open)}
        disabled={violations.length === 0}
        aria-expanded={open}
      >
        <span className="text-ink font-mono text-xs">
          {t("learner", { id: a.userId.slice(0, 8) })}
        </span>
        <span className="text-muted-foreground text-xs">
          {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : "—"}
        </span>
        <span className="tabular-nums">{a.scorePercent}%</span>
        <Badge variant={a.passed ? "success" : "outline"}>
          {a.passed ? t("passed") : t("notPassed")}
        </Badge>
        {a.proctoring &&
          (violations.length > 0 ? (
            <Badge variant="warning" className="gap-1">
              <ShieldAlert className="size-3" />
              {t("reports", { count: violations.length })}
              {a.proctoring.truncated && "+"}
            </Badge>
          ) : (
            <Badge variant="outline">{t("clean")}</Badge>
          ))}
        {violations.length > 0 && (
          <ChevronDown
            className={`text-muted-foreground ms-auto size-4 transition-transform ${open ? "rotate-180" : ""}`}
          />
        )}
      </button>
      {open && (
        <ol className="text-muted-foreground mt-2 space-y-1 border-s ps-3 text-xs">
          {violations.map((v, i) => (
            <li key={i}>
              <span className="text-ink font-mono">{clock(v.atSecond)}</span>{" "}
              {VIOLATION_CODES.includes(v.code) ? t(`violations.${v.code}`) : v.code}
              {v.detail && <span> · {v.detail}</span>}
            </li>
          ))}
          <li className="pt-1">
            {t("disclaimer", { preset: a.proctoring?.policy.preset ?? "standard" })}
          </li>
        </ol>
      )}
    </li>
  );
};
