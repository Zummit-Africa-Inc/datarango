"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  toast,
} from "@datarango/ui";

import {
  putSolution,
  useCompleteSolutionUpload,
  useCreateSolutionUpload,
  type Competition,
} from "@/hooks/arena";

export interface AnswerKeyValue {
  file: File | null;
  idColumn: string;
  targetColumn: string;
}

export const EMPTY_ANSWER_KEY: AnswerKeyValue = {
  file: null,
  idColumn: "id",
  targetColumn: "target",
};

export const answerKeyComplete = (v: AnswerKeyValue) =>
  !!v.file && v.idColumn.trim().length > 0 && v.targetColumn.trim().length > 0;

/** The answer CSV and which of its columns hold the row id and the true value. */
export const AnswerKeyFields = ({
  value,
  onChange,
}: {
  value: AnswerKeyValue;
  onChange: (next: AnswerKeyValue) => void;
}) => {
  const t = useTranslations("console.answerKey");
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="space-y-1.5 sm:col-span-3">
        <Label htmlFor="key-file">{t("file")}</Label>
        <Input
          id="key-file"
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => onChange({ ...value, file: e.target.files?.[0] ?? null })}
        />
        <p className="text-muted-foreground text-xs">{t("fileHint")}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="key-id">{t("idColumn")}</Label>
        <Input
          id="key-id"
          value={value.idColumn}
          onChange={(e) => onChange({ ...value, idColumn: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="key-target">{t("targetColumn")}</Label>
        <Input
          id="key-target"
          value={value.targetColumn}
          onChange={(e) => onChange({ ...value, targetColumn: e.target.value })}
        />
      </div>
    </div>
  );
};

/** Ticket, PUT, complete: the three steps of saving an answer key. */
export const useUploadAnswerKey = () => {
  const createUpload = useCreateSolutionUpload();
  const complete = useCompleteSolutionUpload();
  return async (competitionId: string, value: AnswerKeyValue) => {
    if (!value.file) throw new Error("No file chosen.");
    const ticket = await createUpload.mutateAsync({ competitionId });
    await putSolution(ticket, value.file);
    await complete.mutateAsync({
      competitionId,
      idColumn: value.idColumn.trim(),
      targetColumn: value.targetColumn.trim(),
    });
  };
};

export const AnswerKeyDialog = ({
  competition,
  onDone,
}: {
  competition: Competition;
  onDone: () => void;
}) => {
  const t = useTranslations("console.answerKey");
  const upload = useUploadAnswerKey();
  const [value, setValue] = useState<AnswerKeyValue>(EMPTY_ANSWER_KEY);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await upload(competition.id, value);
      toast.success(t("saved"));
      onDone();
    } catch (error) {
      // API errors toast themselves; storage errors don't.
      if (error instanceof Error && !("problem" in error)) toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("dialogTitle", { title: competition.title })}</DialogTitle>
          <DialogDescription>
            {competition.hasSolution ? t("replaceHint") : t("dialogHint")}
          </DialogDescription>
        </DialogHeader>
        <AnswerKeyFields value={value} onChange={setValue} />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{t("cancel")}</Button>
          </DialogClose>
          <Button disabled={busy || !answerKeyComplete(value)} onClick={() => void save()}>
            {busy ? t("uploading") : t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
