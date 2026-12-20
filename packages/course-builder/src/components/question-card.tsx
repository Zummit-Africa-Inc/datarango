"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, GripVertical, Pencil, Trash2 } from "lucide-react";

import { Badge, Button, ConfirmDestructive } from "@datarango/ui";

import { QuestionForm, cleanDraft, draftFromQuestion, type QuestionDraft } from "./question-form";
import type { DragHandleProps } from "./sortable";
import {
  isChoiceKind,
  useRemoveQuestion,
  useUpdateQuestion,
  type AuthoredQuestion,
} from "../hooks/assessment";

export const QuestionCard = ({
  quizId,
  question,
  index,
  handle,
  frozen,
  removable = true,
}: {
  quizId: string;
  question: AuthoredQuestion;
  index: number;
  handle: DragHandleProps;
  /** Submitted quizzes are immutable — the backend refuses edits either way. */
  frozen: boolean;
  /** False for a published quiz's last question: it must keep one. */
  removable?: boolean;
}) => {
  const t = useTranslations("courseBuilder.question.card");
  const tk = useTranslations("courseBuilder.questionKinds");
  const update = useUpdateQuestion(quizId);
  const remove = useRemoveQuestion(quizId);

  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draft, setDraft] = useState<QuestionDraft>(() => draftFromQuestion(question));

  const startEditing = () => {
    setDraft(draftFromQuestion(question));
    setEditing(true);
  };

  const save = () => {
    const cleaned = cleanDraft(draft);
    update.mutate(
      {
        questionId: question.id,
        kind: cleaned.kind,
        prompt: cleaned.prompt.trim(),
        points: cleaned.points,
        // Options and the key always travel together: the server validates the
        // merged result, and sending one without the other is how a key ends up
        // pointing at an option that no longer exists.
        options: cleaned.options,
        correct: cleaned.correct,
        requiresManualGrading: cleaned.requiresManualGrading,
        starterCode: cleaned.kind === "notebook" ? cleaned.starterCode : undefined,
      },
      { onSuccess: () => setEditing(false) },
    );
  };

  if (editing) {
    return (
      <div className="border-border bg-card mb-2 rounded-xs border p-3">
        <QuestionForm
          draft={draft}
          onChange={setDraft}
          onSubmit={save}
          onCancel={() => setEditing(false)}
          submitLabel={t("save")}
          pending={update.isPending}
        />
      </div>
    );
  }

  return (
    <div className="border-border bg-card group mb-2 rounded-xs border">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground cursor-grab rounded-xs p-1 active:cursor-grabbing"
          aria-label={t("reorder", { number: index + 1 })}
          {...handle}
        >
          <GripVertical className="size-4" />
        </button>

        <span className="text-muted-foreground w-6 shrink-0 text-xs tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>

        <p className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
          {question.prompt || <span className="text-muted-foreground italic">{t("noPrompt")}</span>}
        </p>

        <Badge variant="ghost">{tk(question.kind)}</Badge>
        {question.requiresManualGrading && <Badge variant="outline">{t("youMark")}</Badge>}
        <span className="text-muted-foreground text-xs tabular-nums">
          {question.points} pt{question.points === 1 ? "" : "s"}
        </span>

        {!frozen && (
          <>
            <Button size="sm" variant="ghost" onClick={startEditing} aria-label={t("edit")}>
              <Pencil className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmingDelete(true)}
              disabled={!removable || remove.isPending}
              title={removable ? undefined : t("keepOne")}
              aria-label={t("delete")}
            >
              <Trash2 className="size-3.5" />
            </Button>
            <ConfirmDestructive
              open={confirmingDelete}
              onOpenChange={setConfirmingDelete}
              title={t("deleteTitle", { number: index + 1 })}
              description={t("deleteBody")}
              pending={remove.isPending}
              onConfirm={() =>
                remove.mutate(
                  { questionId: question.id },
                  { onSuccess: () => setConfirmingDelete(false) },
                )
              }
            />
          </>
        )}
      </div>

      <div className="border-border border-t px-3 py-2 pl-12">
        {question.requiresManualGrading ? (
          <p className="text-muted-foreground text-xs">{t("noKey")}</p>
        ) : isChoiceKind(question.kind) ? (
          <ul className="space-y-1">
            {question.options.map((option) => {
              const correct = question.correct.includes(option.id);
              return (
                <li
                  key={option.id}
                  className={
                    correct
                      ? "text-foreground flex items-center gap-1.5 text-xs font-medium"
                      : "text-muted-foreground flex items-center gap-1.5 text-xs"
                  }
                >
                  <Check className={correct ? "size-3 shrink-0" : "size-3 shrink-0 opacity-0"} />
                  {option.text}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">
            {t.rich("matches", {
              pattern: question.correct[0] ?? "",
              code: (chunks) => <code className="text-foreground font-mono">{chunks}</code>,
            })}
          </p>
        )}
      </div>
    </div>
  );
};
