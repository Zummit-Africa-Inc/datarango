/** Code and `$$` formulas, which a stray `$` rule must not reach into. */
const KEPT = /(```[\s\S]*?(?:```|$)|`[^`\n]*`|\$\$[\s\S]*?\$\$)/;

/**
 * An answer's formulas the way Markdown here reads them. Models also write
 * `$x$`, and bars inside a formula, which would end a table's cell.
 * "$5 and $10" stays money: a formula doesn't touch a space on the inside or a
 * digit after it.
 */
export const tidyFormulas = (text: string) =>
  text.includes("$")
    ? text
        .split(KEPT)
        .map((part, index) =>
          index % 2 === 1
            ? part
            : part.replace(/(?<![\\$\w])\$(?![\s$])([^$\n]*[^\s$\\])\$(?![\d$])/g, "$$$$$1$$$$"),
        )
        .join("")
        .split(KEPT)
        .map((part, index) =>
          index % 2 === 1 && part.startsWith("$$") && !part.includes("\n")
            ? part.replace(/\\\|/g, "\\Vert ").replace(/\|/g, "\\vert ")
            : part,
        )
        .join("")
    : text;
