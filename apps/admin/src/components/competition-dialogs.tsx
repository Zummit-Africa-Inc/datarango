"use client";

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
  toast,
} from "@datarango/ui";

import { Field } from "@/components/form";
import {
  putToTicket,
  useCloseCompetition,
  useCompleteSolutionUpload,
  useCreateSolutionUpload,
  type Competition,
} from "@/hooks/arena";

/** Closing is final: entries stop and the leaderboard becomes the record. */
export const CloseDialog = ({
  competition,
  onDone,
}: {
  competition: Competition;
  onDone: () => void;
}) => {
  const close = useCloseCompetition();
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close {competition.title}?</DialogTitle>
          <DialogDescription>
            Entries stop and the leaderboard becomes final. A closed competition can&apos;t reopen.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Keep it open</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={close.isPending}
            onClick={() => close.mutate({ competitionId: competition.id }, { onSuccess: onDone })}
          >
            {close.isPending ? "Closing…" : "Close competition"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/**
 * The hidden answer key entries are scored against: a CSV with an id column
 * and the true target. It's never downloadable by anyone.
 */
export const AnswerKeyDialog = ({
  competition,
  onDone,
}: {
  competition: Competition;
  onDone: () => void;
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [idColumn, setIdColumn] = useState("id");
  const [targetColumn, setTargetColumn] = useState("target");
  const [busy, setBusy] = useState(false);
  const createUpload = useCreateSolutionUpload();
  const complete = useCompleteSolutionUpload();

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const ticket = await createUpload.mutateAsync({ competitionId: competition.id });
      await putToTicket(ticket, file);
      await complete.mutateAsync({
        competitionId: competition.id,
        idColumn: idColumn.trim(),
        targetColumn: targetColumn.trim(),
      });
      onDone();
    } catch (error) {
      if (error instanceof Error && !("problem" in error)) toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Answer key for {competition.title}</DialogTitle>
          <DialogDescription>
            A CSV with one row per test example: its id and the true value. Entries are scored
            against it; nobody can download it.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="CSV file" htmlFor="key-file">
            <Input
              id="key-file"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="Id column" htmlFor="key-id">
            <Input id="key-id" value={idColumn} onChange={(e) => setIdColumn(e.target.value)} />
          </Field>
          <Field label="Target column" htmlFor="key-target">
            <Input
              id="key-target"
              value={targetColumn}
              onChange={(e) => setTargetColumn(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            disabled={busy || !file || !idColumn.trim() || !targetColumn.trim()}
            onClick={() => void save()}
          >
            {busy ? "Uploading…" : "Save answer key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
