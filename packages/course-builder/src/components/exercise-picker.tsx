"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { AlertTriangle, Check } from "lucide-react";

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@datarango/ui";

import { usableInCourse, useMyQuizzes } from "../hooks/assessment";

/**
 * Sets a module's end-of-module exercise.
 *
 * This is the join between the two halves of Phase 2: a module cannot be
 * published without an exercise, the exercise is a quiz, and a learner completes
 * the module only by passing it. Lessons alone never finish a module.
 *
 * Only **published** quizzes are offered. A draft is invisible to learners
 * (RLS admits non-owners to published rows only), so attaching one would produce
 * a module nobody could ever complete — the failure would surface much later, to
 * the learner rather than the author. A quiz set to the quiz library only is
 * left out too: the server refuses it inside a course.
 *
 * The same list picks a course's end-of-course test, which passes its own
 * `trigger`, `title` and `description` in place of the module wording.
 */
export const ExercisePicker = ({
  moduleTitle = "",
  exerciseId,
  onSelect,
  pending,
  trigger,
  title,
  description,
}: {
  moduleTitle?: string;
  exerciseId: string | null;
  onSelect: (quizId: string) => void;
  pending: boolean;
  /** Replaces the status badge that opens the picker. */
  trigger?: React.ReactNode;
  title?: string;
  description?: React.ReactNode;
}) => {
  const t = useTranslations("courseBuilder.exercise");
  const [open, setOpen] = useState(false);
  // The library is paged now (it always claimed to be; the server ignored it).
  // A page rather than the whole library, and `total` says so out loud below
  // instead of letting a long library quietly end at the fold.
  const PAGE_SIZE = 100;
  const { data, isLoading } = useMyQuizzes({ pageSize: PAGE_SIZE });

  const published = (data?.quizzes ?? []).filter((q) => q.status === "published");
  const publishable = published.filter(usableInCourse);
  const libraryOnly = published.length - publishable.length;
  const drafts = (data?.quizzes ?? []).filter((q) => q.status === "draft");
  const current = (data?.quizzes ?? []).find((q) => q.id === exerciseId);
  const unlisted = Math.max(0, (data?.total ?? 0) - (data?.quizzes.length ?? 0));

  const choose = (quizId: string) => {
    onSelect(quizId);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className="focus-visible:ring-ring rounded-xs focus-visible:ring-2 focus-visible:outline-none"
            aria-label={
              exerciseId ? t("change", { module: moduleTitle }) : t("set", { module: moduleTitle })
            }
          >
            {exerciseId ? (
              <Badge variant="success">{t("isSet")}</Badge>
            ) : (
              <Badge variant="outline" className="gap-1">
                <AlertTriangle className="size-3" />
                {t("none")}
              </Badge>
            )}
          </button>
        )}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title ?? t("title")}</DialogTitle>
          <DialogDescription>
            {description ??
              t.rich("description", {
                module: moduleTitle,
                em: (chunks) => <em>{chunks}</em>,
              })}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-80 space-y-1 overflow-y-auto overscroll-contain py-2">
          {isLoading ? (
            <p className="text-muted-foreground text-sm">{t("loading")}</p>
          ) : publishable.length === 0 ? (
            <div className="border-border rounded-xs border px-4 py-6 text-center">
              <p className="text-foreground text-sm font-medium">{t("empty")}</p>
              <p className="text-muted-foreground mt-1 text-sm">
                {drafts.length > 0 ? t("drafts", { count: drafts.length }) : t("emptyHint")}
              </p>
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link href="/quizzes">{t("goToQuizzes")}</Link>
              </Button>
            </div>
          ) : (
            publishable.map((quiz) => {
              const selected = quiz.id === exerciseId;
              return (
                <button
                  key={quiz.id}
                  type="button"
                  disabled={pending}
                  onClick={() => choose(quiz.id)}
                  className="border-border hover:bg-muted/50 flex w-full items-center gap-3 rounded-xs border px-3 py-2 text-left text-sm transition-colors disabled:opacity-60"
                >
                  <Check
                    className={
                      selected ? "text-foreground size-4 shrink-0" : "size-4 shrink-0 opacity-0"
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block truncate font-medium">{quiz.title}</span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {t("quizLine", {
                        pass: quiz.passThresholdPercent,
                        attempts: quiz.maxAttempts,
                      })}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        {current && (
          <p className="text-muted-foreground text-xs">
            {t.rich("current", {
              title: current.title,
              strong: (chunks) => <span className="text-foreground font-medium">{chunks}</span>,
            })}
          </p>
        )}

        {libraryOnly > 0 && <p className="text-muted-foreground text-xs">{t("libraryOnly")}</p>}

        {unlisted > 0 && (
          // Said rather than hidden: a picker that silently shows the first
          // hundred of a longer library looks identical to one showing all of
          // them, and the quiz you want is simply never there.
          <p className="text-muted-foreground text-xs">
            {t("unlisted", { shown: PAGE_SIZE, more: unlisted })}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
