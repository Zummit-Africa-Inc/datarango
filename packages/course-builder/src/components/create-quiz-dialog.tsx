"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DifficultySelect,
  Input,
  Label,
  Textarea,
  type Difficulty,
} from "@datarango/ui";

import { useCreateQuiz, type QuizPlacement } from "../hooks/assessment";
import { QuizPlacementSelect } from "./quiz-placement";

export const CreateQuizDialog = () => {
  const t = useTranslations("courseBuilder.createQuiz");
  const tPlacement = useTranslations("courseBuilder.placement");
  const router = useRouter();
  const create = useCreateQuiz();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [threshold, setThreshold] = useState("70");
  const [maxAttempts, setMaxAttempts] = useState("0");
  const [minutes, setMinutes] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [placement, setPlacement] = useState<QuizPlacement>("both");

  const thresholdValue = Number(threshold);
  const attemptsValue = Number(maxAttempts);
  const canSubmit =
    title.trim().length > 0 &&
    Number.isInteger(thresholdValue) &&
    thresholdValue >= 0 &&
    thresholdValue <= 100 &&
    Number.isInteger(attemptsValue) &&
    attemptsValue >= 0;

  const reset = () => {
    setTitle("");
    setDescription("");
    setThreshold("70");
    setMaxAttempts("0");
    setMinutes("");
    setDifficulty("beginner");
    setPlacement("both");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const parsedMinutes = Number(minutes);
    create.mutate(
      {
        title: title.trim(),
        description: description.trim(),
        passThresholdPercent: thresholdValue,
        maxAttempts: attemptsValue,
        // Blank means untimed, which is a real choice rather than a missing value.
        timeLimitSeconds: minutes.trim() && parsedMinutes > 0 ? parsedMinutes * 60 : null,
        difficulty,
        placement,
      },
      {
        onSuccess: (quiz) => {
          setOpen(false);
          reset();
          router.push(`/quizzes/${quiz.id}`);
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>{t("new")}</Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="quiz-title">{t("quizTitle")}</Label>
              <Input
                id="quiz-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("titlePlaceholder")}
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quiz-description">{t("quizDescription")}</Label>
              <Textarea
                id="quiz-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("descriptionPlaceholder")}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="quiz-difficulty">{t("difficulty")}</Label>
                <DifficultySelect
                  id="quiz-difficulty"
                  value={difficulty}
                  onChange={setDifficulty}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quiz-placement">{tPlacement("label")}</Label>
                <QuizPlacementSelect
                  id="quiz-placement"
                  value={placement}
                  onChange={setPlacement}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="quiz-threshold">{t("passMark")}</Label>
                <Input
                  id="quiz-threshold"
                  type="number"
                  min={0}
                  max={100}
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quiz-attempts">{t("attempts")}</Label>
                <Input
                  id="quiz-attempts"
                  type="number"
                  min={0}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">{t("attemptsHint")}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quiz-minutes">{t("timeLimit")}</Label>
                <Input
                  id="quiz-minutes"
                  type="number"
                  min={0}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  placeholder="—"
                />
                <p className="text-muted-foreground text-xs">{t("timeLimitHint")}</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit || create.isPending}>
              {create.isPending ? t("creating") : t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
