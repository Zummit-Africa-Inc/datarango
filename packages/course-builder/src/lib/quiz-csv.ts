import type { AddQuestionInput, QuestionKind } from "../hooks/assessment";

/**
 * The quiz upload format: one question per row. Choice questions list up to
 * six options and name the right one(s) by letter; short answers list the
 * accepted answers. Grading ignores case and surrounding spaces.
 */
export const QUIZ_CSV_COLUMNS = [
  "type",
  "question",
  "points",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "option_e",
  "option_f",
  "answer",
] as const;

export const QUIZ_CSV_TEMPLATE = [
  QUIZ_CSV_COLUMNS.join(","),
  'single,"Which function returns the number of rows in a pandas DataFrame?",1,len(df),df.count(),df.size,df.shape[1],,,A',
  'multiple,"Which of these are supervised learning methods?",2,Linear regression,K-means,Decision tree,PCA,,,A;C',
  'short,"What does the acronym CSV stand for?",1,,,,,,,Comma separated values|Comma-separated values',
].join("\r\n");

const TYPES: Record<string, QuestionKind> = {
  single: "mcq",
  mcq: "mcq",
  multiple: "multiSelect",
  multiselect: "multiSelect",
  short: "shortAnswer",
  shortanswer: "shortAnswer",
};

/** RFC 4180 rows: quoted fields may hold commas, quotes ("") and line breaks. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A bad file or row: a key under courseBuilder.quizImport.csv, with what it needs. */
export interface CsvProblem {
  code:
    | "empty"
    | "header"
    | "type"
    | "prompt"
    | "points"
    | "answer"
    | "twoOptions"
    | "unknownAnswer"
    | "oneAnswer"
    | "noQuestions";
  line?: number;
  answer?: string;
}

export interface ParsedQuiz {
  questions: AddQuestionInput[];
  errors: CsvProblem[];
}

/** Turns an uploaded sheet into questions, with a readable error per bad row. */
export const questionsFromCsv = (text: string): ParsedQuiz => {
  const rows = parseCsv(text);
  const errors: CsvProblem[] = [];
  const questions: AddQuestionInput[] = [];
  if (rows.length === 0) return { questions, errors: [{ code: "empty" }] };

  const header = rows[0]!.map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col("type") < 0 || col("question") < 0 || col("answer") < 0) {
    return {
      questions,
      errors: [{ code: "header" }],
    };
  }

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? "").trim() : "");
    const kind =
      TYPES[
        get("type")
          .toLowerCase()
          .replace(/[\s_-]/g, "")
      ];
    const prompt = get("question");
    const points = get("points") ? Number(get("points")) : 1;
    const answer = get("answer");

    if (!kind) return errors.push({ code: "type", line });
    if (!prompt) return errors.push({ code: "prompt", line });
    if (!Number.isInteger(points) || points < 1 || points > 100) {
      return errors.push({ code: "points", line });
    }
    if (!answer) return errors.push({ code: "answer", line });

    if (kind === "shortAnswer") {
      const accepted = answer
        .split("|")
        .map((a) => a.trim())
        .filter(Boolean);
      // "|" alone would make a pattern that accepts a blank answer.
      if (accepted.length === 0) return errors.push({ code: "answer", line });
      questions.push({
        kind,
        prompt,
        points,
        options: [],
        correct: [`^\\s*(?:${accepted.map(escapeRegex).join("|")})\\s*$`],
      });
      return;
    }

    const options = ["a", "b", "c", "d", "e", "f"]
      .map((id) => ({ id, text: get(`option_${id}`) }))
      .filter((o) => o.text);
    if (options.length < 2) return errors.push({ code: "twoOptions", line });

    const letters = answer
      .split(/[;,\s]+/)
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
    const correct = [...new Set(letters)];
    if (correct.length === 0) return errors.push({ code: "answer", line });
    const unknown = correct.filter((id) => !options.some((o) => o.id === id));
    if (unknown.length > 0) {
      return errors.push({
        code: "unknownAnswer",
        line,
        answer: unknown.join(", ").toUpperCase(),
      });
    }
    if (kind === "mcq" && correct.length !== 1) {
      return errors.push({ code: "oneAnswer", line });
    }
    questions.push({ kind, prompt, points, options, correct });
  });

  if (questions.length === 0 && errors.length === 0) errors.push({ code: "noQuestions" });
  return { questions, errors };
};

export const downloadQuizTemplate = () => {
  const blob = new Blob([QUIZ_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "datarango-quiz-template.csv";
  a.click();
  URL.revokeObjectURL(url);
};
