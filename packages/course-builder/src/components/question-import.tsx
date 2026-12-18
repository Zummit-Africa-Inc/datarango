"use client";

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
export const questionFromRow = (row: Record<string, string>): AddQuestionInput => {
  const rawKind = csvField(row, "kind");
  const kind = KINDS[rawKind.toLowerCase().replace(/[\s_-]/g, "")];
  if (!kind) {
    throw new Error(
      rawKind
        ? `Unknown kind "${rawKind}". Use mcq, multi_select, short_answer or code_snippet.`
        : "Kind is missing.",
    );
  }

  const prompt = csvField(row, "prompt").trim();
  if (!prompt) throw new Error("Prompt is missing.");

  const rawPoints = csvField(row, "points").trim();
  const points = rawPoints === "" ? 1 : Number(rawPoints);
  if (!Number.isInteger(points) || points < 1) {
    throw new Error(`Points must be a whole number of at least 1, not "${rawPoints}".`);
  }

  const manual = YES.has(csvField(row, "manual_review").trim().toLowerCase());
  const correct = csvField(row, "correct").trim();

  if (kind === "mcq" || kind === "multiSelect") {
    const texts = csvField(row, "options")
      .split("|")
      .map((text) => text.trim())
      .filter(Boolean);
    if (texts.length < 2) throw new Error("Give at least two options, separated by |.");
    if (texts.length > LETTERS.length) throw new Error("Too many options.");
    const options = texts.map((text, i) => ({ id: LETTERS[i]!, text }));

    const picked = correct
      .split(/[|,;\s]+/)
      .map((letter) => letter.trim().toLowerCase())
      .filter(Boolean);
    if (picked.length === 0) throw new Error("Correct is missing: give the option letter, e.g. A.");
    const unknown = picked.find((letter) => !options.some((o) => o.id === letter));
    if (unknown)
      throw new Error(`Correct names option "${unknown.toUpperCase()}", which isn't there.`);
    if (kind === "mcq" && picked.length !== 1) {
      throw new Error(
        "Multiple choice takes exactly one correct option; use multi_select for more.",
      );
    }

    return { kind, prompt, points, options, correct: [...new Set(picked)] };
  }

  if (manual) {
    return { kind, prompt, points, options: [], correct: [], requiresManualGrading: true };
  }
  if (!correct)
    throw new Error("Correct is missing: give the answer pattern, or set manual_review to yes.");
  try {
    new RegExp(correct);
  } catch {
    throw new Error(`"${correct}" isn't a valid pattern.`);
  }
  return { kind, prompt, points, options: [], correct: [correct] };
};

/**
 * Template download and bulk upload for a draft quiz's questions. Rows are
 * added one at a time, in file order, through the same endpoint as the form.
 */
export const QuestionImport = ({ quizId }: { quizId: string }) => {
  const add = useImportQuestion(quizId);

  return (
    <ImportMenu
      name="quiz-questions"
      columns={COLUMNS}
      required={["kind", "prompt"]}
      sample={SAMPLE}
      maxRows={200}
      onImport={(records) =>
        importEach(records, (record) => add.mutateAsync(questionFromRow(record)), undefined, 1)
      }
    />
  );
};
