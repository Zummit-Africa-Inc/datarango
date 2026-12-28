/**
 * ANSI SGR colour codes → styled segments. IPython colours its tracebacks;
 * showing the escape codes raw makes them unreadable, and dropping them loses
 * where the error points. Only colours and bold are kept.
 */

export interface AnsiSegment {
  text: string;
  color?: string;
  bold?: boolean;
}

// Theme-neutral: readable on both light and dark cards.
const COLORS = [
  "#6b7280", // black → grey, so it stays visible on dark
  "#dc2626",
  "#16a34a",
  "#ca8a04",
  "#2563eb",
  "#9333ea",
  "#0891b2",
  "#9ca3af",
];

// eslint-disable-next-line no-control-regex
const SGR = /\x1b\[([0-9;]*)m/g;
// eslint-disable-next-line no-control-regex
const OTHER_ESCAPES = /\x1b\[[0-9;?]*[A-Za-z]/g;

/** The colour after a 38 or 48, and how many numbers it took. */
const extendedColor = (rest: number[]): { color?: string; length: number } => {
  if (rest[0] === 2) {
    const rgb = rest.slice(1, 4);
    return rgb.length === 3 ? { color: `rgb(${rgb.join(", ")})`, length: 4 } : { length: 4 };
  }
  const n = rest[1];
  if (rest[0] !== 5 || n === undefined) return { length: rest.length };
  // The first 16 are the plain colours above; the rest are a colour cube and greys.
  if (n < 16) return { color: COLORS[n % 8], length: 2 };
  if (n >= 232) {
    const grey = 8 + (n - 232) * 10;
    return { color: `rgb(${grey}, ${grey}, ${grey})`, length: 2 };
  }
  const level = (v: number) => (v === 0 ? 0 : 55 + v * 40);
  const cube = n - 16;
  const rgb = [Math.floor(cube / 36), Math.floor(cube / 6) % 6, cube % 6].map(level);
  return { color: `rgb(${rgb.join(", ")})`, length: 2 };
};

export const parseAnsi = (input: string): AnsiSegment[] => {
  const segments: AnsiSegment[] = [];
  let color: string | undefined;
  let bold = false;
  let last = 0;

  const push = (text: string) => {
    const clean = text.replace(OTHER_ESCAPES, "");
    if (clean) segments.push({ text: clean, color, bold });
  };

  for (const match of input.matchAll(SGR)) {
    push(input.slice(last, match.index));
    last = match.index + match[0].length;
    const params = match[1] ?? "";
    const codes = params === "" ? [0] : params.split(";").map(Number);
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i]!;
      if (code === 38 || code === 48) {
        // An extended colour carries its own numbers (5;n or 2;r;g;b), which
        // are not codes in their own right.
        const extended = extendedColor(codes.slice(i + 1));
        if (code === 38) color = extended.color ?? color;
        i += extended.length;
      } else if (code === 0) {
        color = undefined;
        bold = false;
      } else if (code === 1) bold = true;
      else if (code === 22) bold = false;
      else if (code === 39) color = undefined;
      else if (code >= 30 && code <= 37) color = COLORS[code - 30];
      else if (code >= 90 && code <= 97) color = COLORS[code - 90];
    }
  }
  push(input.slice(last));
  return segments;
};

export const stripAnsi = (input: string): string =>
  parseAnsi(input)
    .map((s) => s.text)
    .join("");
