import { describe, expect, it } from "vitest";

import {
  MAX_FILES_CHARS,
  MAX_NOTEBOOK_CHARS,
  UnreadableFileError,
  fitNotebook,
  readFiles,
} from "./attachments";

const file = (name: string, text: string) => new File([text], name);

describe("readFiles", () => {
  it("readFiles_WhenFilesFit_ShouldSendThemWhole", async () => {
    expect(await readFiles([file("a.py", "x = 1"), file("b.csv", "a,b")])).toEqual([
      { name: "a.py", text: "x = 1" },
      { name: "b.csv", text: "a,b" },
    ]);
  });

  it("readFiles_WhenOneIsLarge_ShouldCutOnlyThatOne", async () => {
    const [large, small] = await readFiles([
      file("big.txt", "x".repeat(50_000)),
      file("s.txt", "ok"),
    ]);
    expect(small!.text).toBe("ok");
    expect(large!.text.length).toBe(MAX_FILES_CHARS - 2);
  });

  it("readFiles_WhenNotebook_ShouldSendCellsWithoutOutputs", async () => {
    const notebook = JSON.stringify({
      cells: [
        { cell_type: "markdown", source: ["# Title\n", "text"] },
        { cell_type: "code", source: ["import pandas\n", "df"], outputs: [{ data: "SECRET" }] },
      ],
    });
    const [sent] = await readFiles([file("n.ipynb", notebook)]);
    expect(sent!.text).toBe("# # Title\n# text\n\nimport pandas\ndf");
  });

  it("readFiles_WhenNotText_ShouldThrowWithItsName", async () => {
    await expect(readFiles([file("p.txt", "a\0b")])).rejects.toBeInstanceOf(UnreadableFileError);
    await expect(readFiles([file("n.ipynb", "not json")])).rejects.toMatchObject({
      fileName: "n.ipynb",
    });
  });
});

describe("fitNotebook", () => {
  it("fitNotebook_WhenTooLong_ShouldKeepBothEnds", () => {
    const code = `read_csv("top")${"x".repeat(100_000)}last_line`;
    const fitted = fitNotebook(code);
    expect(fitted.length).toBe(MAX_NOTEBOOK_CHARS);
    expect(fitted.startsWith('read_csv("top")')).toBe(true);
    expect(fitted.endsWith("last_line")).toBe(true);
  });
});
