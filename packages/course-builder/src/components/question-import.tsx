"use client";

import { useTranslations } from "next-intl";

import { csvField, ImportMenu, importEach } from "@datarango/ui";

import { useImportQuestion, type AddQuestionInput, type QuestionKind } from "../hooks/assessment";

const COLUMNS = ["kind", "prompt", "points", "options", "correct", "manual_review"];

const SAMPLE = [
  [
    "mcq",
    "What does CSV stand for?",
    "1",
    "Comma-separated values | Common system values | Coded sheet view",
    "A",
    "",
  ],
  [
    "multi_select",
    "Which of these are Python libraries?",
    "2",
    "pandas | NumPy | Excel | scikit-learn",
    "A|B|D",
    "",
  ],
  [
    "short_answer",
    "Which function reads a CSV file in pandas?",
    "1",
    "",
    "^\\s*(pd\\.)?read_csv(\\(\\))?\\s*$",
    "",
  ],
  ["code_snippet", "Select the age column of df.", "1", "", "df\\[[\"']age[\"']\\]|df\\.age", ""],
  ["short_answer", "Explain overfitting in one sentence.", "3", "", "", "yes"],
];

const KINDS: Record<string, QuestionKind> = {
  mcq: "mcq",
  multiplechoice: "mcq",
  multiselect: "multiSelect",
  shortanswer: "shortAnswer",
  codesnippet: "codeSnippet",
  code: "codeSnippet",
};

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const YES = new Set(["yes", "y", "true", "1"]);

/**
 * One CSV row as the question the one-at-a-time form would send. Throws a
 * plain-language reason for the row's line in the import summary; the server
 * still checks every question it receives.
 */
/** A bad row: a key under courseBuilder.questionImport.rows, with its values. */
type RowCode =
  | "unknownKind"
  | "noKind"
  | "noPrompt"
  | "points"
  | "twoOptions"
  | "tooManyOptions"
  | "noLetter"
  | "unknownLetter"
  | "oneCorrect"
  | "noPattern"
  | "badPattern";

export class RowProblem extends Error {
  constructor(
    readonly code: RowCode,
    readonly values: Record<string, string> = {},
  ) {
    super(code);
  }
}

export const questionFromRow = (row: Record<string, string>): AddQuestionInput => {
  const rawKind = csvField(row, "kind");
  const kind = KINDS[rawKind.toLowerCase().replace(/[\s_-]/g, "")];
  if (!kind) {
    throw rawKind ? new RowProblem("unknownKind", { kind: rawKind }) : new RowProblem("noKind");
  }

  const prompt = csvField(row, "prompt").trim();
  if (!prompt) throw new RowProblem("noPrompt");

  const rawPoints = csvField(row, "points").trim();
  const points = rawPoints === "" ? 1 : Number(rawPoints);
  if (!Number.isInteger(points) || points < 1) {
    throw new RowProblem("points", { points: rawPoints });
  }

  const manual = YES.has(csvField(row, "manual_review").trim().toLowerCase());
  const correct = csvField(row, "correct").trim();

  if (kind === "mcq" || kind === "multiSelect") {
    const texts = csvField(row, "options")
      .split("|")
      .map((text) => text.trim())
      .filter(Boolean);
    if (texts.length < 2) throw new RowProblem("twoOptions");
    if (texts.length > LETTERS.length) throw new RowProblem("tooManyOptions");
    const options = texts.map((text, i) => ({ id: LETTERS[i]!, text }));

    const picked = correct
      .split(/[|,;\s]+/)
      .map((letter) => letter.trim().toLowerCase())
      .filter(Boolean);
    if (picked.length === 0) throw new RowProblem("noLetter");
    const unknown = picked.find((letter) => !options.some((o) => o.id === letter));
    if (unknown) throw new RowProblem("unknownLetter", { letter: unknown.toUpperCase() });
    if (kind === "mcq" && picked.length !== 1) {
      throw new RowProblem("oneCorrect");
    }

    return { kind, prompt, points, options, correct: [...new Set(picked)] };
  }

  if (manual) {
    return { kind, prompt, points, options: [], correct: [], requiresManualGrading: true };
  }
  if (!correct) throw new RowProblem("noPattern");
  try {
    new RegExp(correct);
  } catch {
    throw new RowProblem("badPattern", { pattern: correct });
  }
  return { kind, prompt, points, options: [], correct: [correct] };
};

/**
 * Template download and bulk upload for a draft quiz's questions. Rows are
 * added one at a time, in file order, through the same endpoint as the form.
 */
export const QuestionImport = ({ quizId }: { quizId: string }) => {
  const t = useTranslations("courseBuilder.questionImport.rows");
  const add = useImportQuestion(quizId);
  const reasonOf = (error: unknown) =>
    error instanceof RowProblem
      ? t(error.code, error.values)
      : error instanceof Error
        ? error.message
        : String(error);

  return (
    <ImportMenu
      name="quiz-questions"
      columns={COLUMNS}
      required={["kind", "prompt"]}
      sample={SAMPLE}
      maxRows={200}
      onImport={(records) =>
        importEach(records, (record) => add.mutateAsync(questionFromRow(record)), reasonOf, 1)
      }
    />
  );
};
