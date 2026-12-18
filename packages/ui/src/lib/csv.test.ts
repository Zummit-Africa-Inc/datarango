import { describe, expect, it } from "vitest";

import { csvField, csvRecords, parseCsv, toCsv } from "./csv";

describe("parseCsv", () => {
  it("handles quotes, doubled quotes, commas and CRLF", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
    ]);
  });

  it("drops a BOM and blank lines, and keeps a last line with no newline", () => {
    expect(parseCsv("\ufeffa,b\n\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps newlines inside quoted cells", () => {
    expect(parseCsv('a\n"line 1\nline 2"\n')).toEqual([["a"], ["line 1\nline 2"]]);
  });
});

describe("csvRecords", () => {
  it("matches headers loosely and reports missing required columns", () => {
    const { records, missing } = csvRecords("Email, Display Name\n a@b.co , Ada\n", [
      "email",
      "displayName",
      "role",
    ]);
    expect(missing).toEqual(["role"]);
    const [first = {}] = records;
    expect(csvField(first, "email")).toBe("a@b.co");
    expect(csvField(first, "display_name")).toBe("Ada");
  });
});

describe("toCsv", () => {
  it("round-trips through parseCsv", () => {
    const rows = [
      ["a,b", 'q"uote'],
      ["plain", ""],
    ];
    expect(parseCsv(toCsv(["x", "y"], rows))).toEqual([["x", "y"], ...rows]);
  });
});
