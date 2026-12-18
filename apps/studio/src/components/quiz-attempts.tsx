"use client";

import { ChevronDown, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { Badge, Skeleton } from "@datarango/ui";

import { useQuizAttempts, type OwnerAttempt, type ViolationCode } from "@/hooks/assessment";

const VIOLATION_LABELS: Record<ViolationCode, string> = {
  fullscreen_exit: "Left fullscreen",
  tab_hidden: "Switched tab or minimized",
  window_blur: "Focused another window",
  copy: "Tried to copy",
  paste: "Tried to paste",
  extra_display: "Extra display connected",
  camera_off: "Camera turned off",
  microphone_off: "Microphone turned off",
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Attempts on this quiz, with what proctoring reported for each. */
export const QuizAttempts = ({ quizId }: { quizId: string }) => {
  const { data, isLoading } = useQuizAttempts(quizId);
  const attempts = data?.attempts ?? [];
  if (isLoading) return <Skeleton skeleton="list" />;
  if (attempts.length === 0) return null;

  const flagged = attempts.filter((a) => (a.proctoring?.violations.length ?? 0) > 0).length;
  return (
    <section>
      <h2 className="font-heading text-ink mb-2 text-sm font-medium">
        Attempts{" "}
        <span className="text-muted-foreground font-normal">
          {attempts.length}
          {flagged > 0 && ` · ${flagged} with proctoring reports`}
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
        <span className="text-ink font-mono text-xs">Learner {a.userId.slice(0, 8)}</span>
        <span className="text-muted-foreground text-xs">
          {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : "—"}
        </span>
        <span className="tabular-nums">{a.scorePercent}%</span>
        <Badge variant={a.passed ? "success" : "outline"}>
          {a.passed ? "Passed" : "Not passed"}
        </Badge>
        {a.proctoring &&
          (violations.length > 0 ? (
            <Badge variant="warning" className="gap-1">
              <ShieldAlert className="size-3" />
              {violations.length} report{violations.length === 1 ? "" : "s"}
              {a.proctoring.truncated && "+"}
            </Badge>
          ) : (
            <Badge variant="outline">Proctored · clean</Badge>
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
              {VIOLATION_LABELS[v.code] ?? v.code}
              {v.detail && <span> · {v.detail}</span>}
            </li>
          ))}
          <li className="pt-1">
            Reported by the learner&apos;s browser ({a.proctoring?.policy.preset} checks), so treat
            it as a signal, not proof.
          </li>
        </ol>
      )}
    </li>
  );
};
