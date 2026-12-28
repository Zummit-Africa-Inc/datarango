import { describe, expect, it } from "vitest";

import { parseCsv, QUIZ_CSV_COLUMNS, QUIZ_CSV_TEMPLATE, questionsFromCsv } from "./quiz-csv";

const HEADER = QUIZ_CSV_COLUMNS.join(",");
/** One row under the template's header. */
const row = (line: string) => questionsFromCsv(`${HEADER}\n${line}`);

describe("parseCsv", () => {
  it("keeps commas, quotes and line breaks inside quoted fields", () => {
    expect(parseCsv('a,"b, ""c""\nd"\r\ne,f')).toEqual([
      ["a", 'b, "c"\nd'],
      ["e", "f"],
    ]);
  });

  it("drops Excel's byte order mark and blank rows", () => {
    expect(parseCsv("\ufeffa,b\n\n , \nc,d\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });
});

describe("questionsFromCsv", () => {
  it("accepts its own template", () => {
    const { questions, errors } = questionsFromCsv(QUIZ_CSV_TEMPLATE);
    expect(errors).toEqual([]);
    expect(questions.map((q) => [q.kind, q.correct])).toEqual([
      ["mcq", ["a"]],
      ["multiSelect", ["a", "c"]],
      ["shortAnswer", [expect.any(String)]],
    ]);
  });

  it("matches short answers exactly, whatever characters they hold", () => {
    const [question] = row("short,Which language?,1,,,,,,,C++|a.b").questions;
    const key = new RegExp(question!.correct[0]!, "i");
    expect(["c++", " C++ ", "A.B"].every((a) => key.test(a))).toBe(true);
    expect(["C", "axb", "C++ or so", ""].some((a) => key.test(a))).toBe(false);
  });

  it.each(["|", " | | "])("refuses %j as the accepted answers: a blank would be right", (a) => {
    expect(row(`short,Why?,1,,,,,,,${a}`)).toEqual({
      questions: [],
      errors: [{ code: "answer", line: 2 }],
    });
  });

  it("counts a repeated letter once", () => {
    expect(row('single,Q,1,x,y,,,,,"A, a"').questions[0]?.correct).toEqual(["a"]);
    expect(row("multiple,Q,1,x,y,z,,,,A;C;A").questions[0]?.correct).toEqual(["a", "c"]);
  });

  it.each([
    ["essay,Q,1,x,y,,,,,A", { code: "type" }],
    ["single,,1,x,y,,,,,A", { code: "prompt" }],
    ["single,Q,0,x,y,,,,,A", { code: "points" }],
    ["single,Q,1.5,x,y,,,,,A", { code: "points" }],
    ["single,Q,101,x,y,,,,,A", { code: "points" }],
    ["single,Q,1,x,y,,,,,", { code: "answer" }],
    ["single,Q,1,x,y,,,,,;", { code: "answer" }],
    ["single,Q,1,x,,,,,,A", { code: "twoOptions" }],
    ["single,Q,1,x,y,,,,,D", { code: "unknownAnswer", answer: "D" }],
    ["single,Q,1,x,y,,,,,A;B", { code: "oneAnswer" }],
  ])("explains what is wrong with %s", (line, problem) => {
    expect(row(line)).toEqual({ questions: [], errors: [{ line: 2, ...problem }] });
  });

  it("keeps the good rows and names the bad ones", () => {
    const { questions, errors } = questionsFromCsv(
      `${HEADER}\nsingle,One,,x,y,,,,,A\nnope,Two,1,x,y,,,,,A\nsingle,Three,2,x,y,,,,,B`,
    );
    expect(questions.map((q) => [q.prompt, q.points])).toEqual([
      ["One", 1],
      ["Three", 2],
    ]);
    expect(errors).toEqual([{ code: "type", line: 3 }]);
  });

  it("says so when the file, its header or its questions are missing", () => {
    expect(questionsFromCsv("").errors).toEqual([{ code: "empty" }]);
    expect(questionsFromCsv("a,b\n1,2").errors).toEqual([{ code: "header" }]);
    expect(questionsFromCsv(HEADER).errors).toEqual([{ code: "noQuestions" }]);
  });
});
