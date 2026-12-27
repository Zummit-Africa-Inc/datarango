/** What the server accepts for all files of one message together (`MAX_FILES_CHARS`). */
export const MAX_FILES_CHARS = 12_000;
/** What the server accepts of a notebook. It checks all of it, and quotes the end. */
export const MAX_NOTEBOOK_CHARS = 60_000;

export interface SentFile {
  name: string;
  text: string;
}

export class UnreadableFileError extends Error {
  constructor(readonly fileName: string) {
    super(`${fileName} is not text`);
    this.name = "UnreadableFileError";
  }
}

const sourceOf = (cell: unknown): string => {
  const { cell_type: type, source } = (cell ?? {}) as { cell_type?: string; source?: unknown };
  const text = Array.isArray(source) ? source.join("") : typeof source === "string" ? source : "";
  return type === "code" ? text : text.replace(/^/gm, "# ");
};

/** A notebook file as its cells' text: outputs and metadata would only use up the room. */
const notebookText = (raw: string): string | null => {
  try {
    const { cells } = JSON.parse(raw) as { cells?: unknown };
    return Array.isArray(cells) ? cells.map(sourceOf).filter(Boolean).join("\n\n") : null;
  } catch {
    return null;
  }
};

/** The text of the attached files, each cut to its share of what one message may carry. */
export const readFiles = async (files: File[]): Promise<SentFile[]> => {
  const read = await Promise.all(
    files.map(async (file) => {
      const raw = await file.text().catch(() => "\0");
      const text = file.name.toLowerCase().endsWith(".ipynb") ? notebookText(raw) : raw;
      if (text === null || text.includes("\0")) throw new UnreadableFileError(file.name);
      return { name: file.name, text };
    }),
  );
  // Shortest first, so what a small file doesn't need goes to the larger ones.
  let left = MAX_FILES_CHARS;
  const cut = new Map<SentFile, string>();
  [...read]
    .sort((a, b) => a.text.length - b.text.length)
    .forEach((file, index) => {
      const share = Math.floor(left / (read.length - index));
      const text = file.text.slice(0, share);
      cut.set(file, text);
      left -= text.length;
    });
  return read.map((file) => ({ name: file.name, text: cut.get(file)! }));
};

/** Keeps the start (where data is loaded) and the end (where people work) of a very long notebook. */
export const fitNotebook = (code: string): string => {
  if (code.length <= MAX_NOTEBOOK_CHARS) return code;
  const head = 15_000;
  const gap = "\n\n# …\n\n";
  return code.slice(0, head) + gap + code.slice(-(MAX_NOTEBOOK_CHARS - head - gap.length));
};
