/**
 * CSV for list import: parsing an uploaded file into rows keyed by header, and
 * building the sample file a list offers as its import template.
 */

/** Splits CSV text into rows of cells: quoted cells, doubled quotes, CRLF or LF. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ""));
};

/** Header keys are matched loosely: "Display name", "display_name" and "displayName" are one key. */
const key = (header: string) =>
  header
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

export interface CsvRecords {
  /** One object per data row, keyed by normalized header ("displayname"). */
  records: Record<string, string>[];
  /** Required columns the file does not have, by their template name. */
  missing: string[];
}

/** Rows as objects keyed by normalized header, and which required columns are absent. */
export const csvRecords = (text: string, required: string[]): CsvRecords => {
  const [header = [], ...body] = parseCsv(text);
  const keys = header.map(key);
  const missing = required.filter((column) => !keys.includes(key(column)));
  const records = body.map((cells) =>
    Object.fromEntries(keys.map((k, i) => [k, (cells[i] ?? "").trim()])),
  );
  return { records, missing };
};

/** Reads a field from a record made by {@link csvRecords}, by its template column name. */
export const csvField = (record: Record<string, string>, column: string): string =>
  record[key(column)] ?? "";

const escapeCell = (value: string) =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/** Builds CSV text: a header row and the given rows. */
export const toCsv = (headers: string[], rows: string[][]): string =>
  [headers, ...rows].map((r) => r.map(escapeCell).join(",")).join("\r\n") + "\r\n";

/** Saves a CSV file in the browser: the import template a list offers. */
export const downloadCsv = (filename: string, headers: string[], rows: string[][]) => {
  const blob = new Blob(["\ufeff", toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/** Lets the user pick one CSV file and resolves with its text, or null if they cancel. */
export const pickCsvFile = (): Promise<string | null> =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      file.text().then(resolve, () => resolve(null));
    };
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
