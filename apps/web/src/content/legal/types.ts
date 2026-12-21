/**
 * A legal document as plain data, rendered by `LegalDocument`.
 *
 * The documents are written in English and English is the version that
 * governs; other languages show a translated note saying so. Inline links use
 * `[label](/path)` or `[label](mailto:...)`; nothing else is parsed.
 */
export type LegalBlock =
  | string
  | { list: string[] }
  | { table: { head: string[]; rows: string[][] } }
  /** The company details from `BUSINESS`, whichever are filled in. */
  | { business: true };

export interface LegalSection {
  /** Anchor id, stable so other pages can link to a section. */
  id: string;
  heading: string;
  blocks: LegalBlock[];
}

export interface LegalDoc {
  /** ISO date of the last change in substance. */
  updated: string;
  intro: string;
  sections: LegalSection[];
}
