import i18next from "eslint-plugin-i18next";

/**
 * Every user-facing string goes through next-intl: no English literals in JSX
 * text, in expressions inside JSX, or in the attributes people read. Values
 * (ids, hrefs, class names, variants) are not text and are left alone.
 *
 * `level` is "warn" while a package still has untranslated copy and "error"
 * once it is done, so a finished package cannot slide back.
 */
export const USER_FACING_ATTRIBUTES = [
  "title",
  "label",
  "placeholder",
  "alt",
  "aria-label",
  "aria-description",
  "aria-valuetext",
  "aria-roledescription",
  "description",
  "subtitle",
  "hint",
  "heading",
  "caption",
  "tooltip",
  "message",
  "empty",
  "emptyText",
  "emptyLabel",
  "confirmLabel",
  "cancelLabel",
  "submitLabel",
  "actionLabel",
  "loadingText",
];

export const i18n = (level = "warn") => ({
  files: ["**/*.tsx"],
  plugins: { i18next },
  rules: {
    "i18next/no-literal-string": [
      level,
      {
        mode: "jsx-only",
        "jsx-attributes": { include: USER_FACING_ATTRIBUTES },
        callees: {
          exclude: [
            "t",
            "t.rich",
            "t.markup",
            "t.has",
            "tl",
            "back",
            "useTranslations",
            "getTranslations",
            "cn",
            "cva",
            "clsx",
            "format",
            "formatDate",
            "formatMoney",
            "formatDuration",
            "toLocaleString",
            "toLocaleDateString",
            "includes",
            "startsWith",
            "endsWith",
            "split",
            "join",
            "replace",
            "padStart",
            "Intl.*",
            "searchParams.*",
            "params.*",
            "router.*",
            "console.*",
          ],
        },
        words: {
          // Not language: punctuation, symbols and numbers on their own;
          // ALL_CAPS ids; single lowercase tokens (values like "grid", "long",
          // "button"); class lists, where every word has a "-", ":" or "[";
          // and the product's name.
          exclude: [
            "^[\\s\\d!-/:-@\\[-`{-~·—–…%°×−←→↑↓✓✕•⌘]+$",
            "^[A-Z0-9_-]+$",
            "^[a-z][a-zA-Z0-9_.:/#-]*$",
            "^(\\S*[-:\\[]\\S*)(\\s+\\S*[-:\\[]\\S*)*$",
            "^Datarango$",
          ],
        },
      },
    ],
  },
});

export default i18n("warn");
