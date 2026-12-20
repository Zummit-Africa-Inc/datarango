"use client";

import { useLocale, useTranslations } from "next-intl";
import { Check, Sparkles } from "lucide-react";
import { useState } from "react";

import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Textarea,
} from "@datarango/ui";

import {
  useDraftQuiz,
  useImportQuestion,
  type DraftQuestion,
  type QuestionKind,
} from "../hooks/assessment";

const KINDS: QuestionKind[] = ["mcq", "multiSelect", "shortAnswer"];
const MIN_SOURCE = 200;

/**
 * Drafts questions from material the creator pastes (a lesson may still be a
 * draft, so the AI can't look it up). Nothing reaches the quiz until the
 * creator adds a question; added ones are ordinary questions they can edit.
 */
export const GenerateQuestionsDialog = ({
  quizId,
  quizTitle,
}: {
  quizId: string;
  quizTitle: string;
}) => {
  const t = useTranslations("courseBuilder.quizDrafts");
  const locale = useLocale();
  const draft = useDraftQuiz();
  const add = useImportQuestion(quizId);

  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [count, setCount] = useState("5");
  const [kinds, setKinds] = useState<QuestionKind[]>(["mcq", "multiSelect"]);
  const [drafts, setDrafts] = useState<DraftQuestion[]>([]);
  const [added, setAdded] = useState<Set<number>>(new Set());

  const n = Number(count);
  const canGenerate =
    source.trim().length >= MIN_SOURCE &&
    Number.isInteger(n) &&
    n >= 1 &&
    n <= 10 &&
    kinds.length > 0;

  const generate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canGenerate) return;
    draft.mutate(
      { source, count: n, kinds, language: locale, title: quizTitle },
      {
        onSuccess: (result) => {
          setDrafts(result.questions);
          setAdded(new Set());
        },
      },
    );
  };

  const keep = (index: number) => {
    const q = drafts[index];
    if (!q || added.has(index)) return;
    add.mutate(
      {
        kind: q.kind,
        prompt: q.prompt,
        points: 1,
        options: q.options,
        correct: q.requiresManualGrading ? [] : q.correct,
        requiresManualGrading: q.requiresManualGrading,
      },
      { onSuccess: () => setAdded((s) => new Set(s).add(index)) },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setDrafts([]);
          setAdded(new Set());
          draft.reset();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Sparkles className="size-4" />
          {t("open")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        {drafts.length === 0 ? (
          <form className="space-y-4" onSubmit={generate}>
            <div className="space-y-1.5">
              <Label htmlFor="draft-source">{t("source")}</Label>
              <Textarea
                id="draft-source"
                rows={10}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder={t("sourceHint")}
              />
              <p className="text-muted-foreground text-xs">
                {t("sourceCount", { n: source.trim().length, min: MIN_SOURCE })}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-6">
              <div className="w-24 space-y-1.5">
                <Label htmlFor="draft-count">{t("count")}</Label>
                <Input
                  id="draft-count"
                  type="number"
                  min={1}
                  max={10}
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                />
              </div>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">{t("kinds")}</legend>
                <div className="flex flex-wrap gap-4">
                  {KINDS.map((kind) => (
                    <label key={kind} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={kinds.includes(kind)}
                        onCheckedChange={(on) =>
                          setKinds((all) => (on ? [...all, kind] : all.filter((k) => k !== kind)))
                        }
                      />
                      {t(`kind.${kind}`)}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <p className="text-muted-foreground text-xs">{t("cost")}</p>
            {draft.error && <p className="text-destructive text-sm">{draft.error.message}</p>}
            <Button type="submit" disabled={!canGenerate || draft.isPending}>
              {draft.isPending ? t("generating") : t("generate")}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-muted-foreground text-sm">{t("review")}</p>
            <ol className="space-y-3">
              {drafts.map((q, i) => (
                <li key={i} className="border-border rounded-xs border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <Badge variant="outline">{t(`kind.${q.kind}`)}</Badge>
                      <p className="text-foreground text-sm font-medium">{q.prompt}</p>
                      {q.options.length > 0 && (
                        <ul className="space-y-1 text-sm">
                          {q.options.map((o) => (
                            <li key={o.id} className="flex items-center gap-2">
                              {q.correct.includes(o.id) ? (
                                <Check
                                  className="text-success size-3.5"
                                  aria-label={t("correct")}
                                />
                              ) : (
                                <span className="size-3.5" />
                              )}
                              {o.text}
                            </li>
                          ))}
                        </ul>
                      )}
                      {q.explanation && (
                        <p className="text-muted-foreground text-xs">
                          {q.requiresManualGrading
                            ? t("modelAnswer", { text: q.explanation })
                            : t("why", { text: q.explanation })}
                        </p>
                      )}
                      {q.requiresManualGrading && (
                        <p className="text-muted-foreground text-xs">{t("manual")}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant={added.has(i) ? "ghost" : "outline"}
                      disabled={added.has(i) || add.isPending}
                      onClick={() => keep(i)}
                    >
                      {added.has(i) ? t("added") : t("add")}
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDrafts([])}>
                {t("again")}
              </Button>
              <Button onClick={() => setOpen(false)}>{t("done")}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
