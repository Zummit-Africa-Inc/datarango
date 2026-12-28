import { describe, expect, it } from "vitest";

import { parseAnsi, stripAnsi } from "./ansi";

const ESC = "\x1b[";

describe("parseAnsi", () => {
  it("colours text until the colour is reset", () => {
    expect(parseAnsi(`${ESC}31mError${ESC}39m: no`)).toEqual([
      { text: "Error", color: "#dc2626", bold: false },
      { text: ": no", color: undefined, bold: false },
    ]);
  });

  it("reads bold and colour from one code, and an empty code as a reset", () => {
    expect(parseAnsi(`${ESC}1;34ma${ESC}mb`)).toEqual([
      { text: "a", color: "#2563eb", bold: true },
      { text: "b", color: undefined, bold: false },
    ]);
  });

  it.each([
    ["38;5;1", "#dc2626"], // once read as "bold"
    ["38;5;186", "rgb(215, 215, 135)"], // what IPython sends for a string
    ["38;5;244", "rgb(128, 128, 128)"],
    ["38;2;10;20;30", "rgb(10, 20, 30)"],
  ])("reads the extended colour %s as one colour", (code, color) => {
    expect(parseAnsi(`${ESC}${code}mx`)).toEqual([{ text: "x", color, bold: false }]);
  });

  it("skips background colours, and still reads what follows them", () => {
    expect(parseAnsi(`${ESC}48;5;31;1mx`)).toEqual([{ text: "x", color: undefined, bold: true }]);
  });

  it("copes with an extended colour that is cut short", () => {
    expect(parseAnsi(`${ESC}38mx${ESC}38;5my`).map((s) => s.text)).toEqual(["x", "y"]);
  });
});

it("stripAnsi leaves only the words", () => {
  expect(stripAnsi(`${ESC}2K${ESC}38;5;28;01mdef${ESC}39;00m f${ESC}1A`)).toBe("def f");
});
