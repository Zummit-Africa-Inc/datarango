"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Upload } from "lucide-react";

import { getApi } from "@datarango/api";
import { Button } from "@datarango/ui";

import type { AuthoredQuestion, Quiz } from "@/hooks/assessment";
import { downloadQuizTemplate, questionsFromCsv } from "@/lib/quiz-csv";

export interface ImportedQuiz {
  quizId: string;
  questionCount: number;
}

/**
 * Builds a quiz from a spreadsheet: download the template, fill it in, upload
 * it. The quiz is created, filled and published in one go, so it is ready to
 * attach; rows that don't parse are listed and nothing is created.
 */
export const QuizImport = ({
  title,
  passScore,
  onImported,
  disabled,
}: {
  title: string;
  passScore: number;
  onImported: (quiz: ImportedQuiz) => void;
  disabled?: boolean;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const importFile = async (file: File) => {
    setErrors([]);
    const parsed = questionsFromCsv(await file.text());
    if (parsed.errors.length > 0) {
      setErrors(parsed.errors);
      return;
    }

    setBusy(true);
    try {
      const api = getApi();
      setStatus("Creating the quiz…");
      const quiz = await api.post<Quiz>("/learning/assessment/quizzes", {
        title: title || file.name.replace(/\.csv$/i, ""),
        description: "",
        passThresholdPercent: passScore,
        maxAttempts: 0,
        timeLimitSeconds: null,
      });
      for (const [i, question] of parsed.questions.entries()) {
        setStatus(`Adding question ${i + 1} of ${parsed.questions.length}…`);
        await api.post<AuthoredQuestion>(
          `/learning/assessment/quizzes/${quiz.id}/questions`,
          question,
        );
      }
      setStatus("Publishing…");
      await api.post(`/learning/assessment/quizzes/${quiz.id}/publish`);
      await queryClient.invalidateQueries({ queryKey: ["assessment-quizzes"] });
      onImported({ quizId: quiz.id, questionCount: parsed.questions.length });
      setStatus(
        `Imported ${parsed.questions.length} question${parsed.questions.length === 1 ? "" : "s"}.`,
      );
    } catch (cause) {
      setStatus(null);
      setErrors([cause instanceof Error ? cause.message : "The import failed."]);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="border-border space-y-3 rounded-md border border-dashed p-4">
      <div className="flex items-start gap-3">
        <FileSpreadsheet className="text-foreground-muted mt-0.5 size-5 shrink-0" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="text-foreground font-medium">Upload questions from a spreadsheet</p>
          <p className="text-foreground-muted mt-0.5">
            One question per row: single or multiple choice (answers by letter) and short answers
            (accepted answers separated by |). Save as CSV and upload.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={downloadQuizTemplate}>
          <Download className="size-4" />
          Sample template
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
        >
          <Upload className="size-4" />
          {busy ? "Importing…" : "Upload CSV"}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
          }}
        />
      </div>
      {status && <p className="text-foreground-muted text-xs">{status}</p>}
      {errors.length > 0 && (
        <ul role="alert" className="text-destructive list-disc space-y-0.5 pl-5 text-xs">
          {errors.slice(0, 8).map((e) => (
            <li key={e}>{e}</li>
          ))}
          {errors.length > 8 && <li>…and {errors.length - 8} more.</li>}
        </ul>
      )}
    </div>
  );
};
