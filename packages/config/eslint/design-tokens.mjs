/**
 * Colours and fonts come from the design tokens in
 * `packages/ui/src/styles/tokens.css` and nowhere else. This guard keeps the
 * names the redesign removed from coming back in a class string:
 *
 * - raw Tailwind palette steps (`text-emerald-600`, `bg-gray-100`): they ignore
 *   dark mode and organisation branding. Use a semantic token (`text-success`,
 *   `bg-muted`) or an accent token (`bg-amber-soft`). The brand's own `ember-*`
 *   scale is allowed.
 * - the v1.1 names (`text-ink`, `border-hairline`, `bg-canvas`, `font-heading`,
 *   `bg-primary-500`): they no longer exist, so Tailwind emits nothing for them
 *   and the element silently loses its colour.
 * - gradients: fills are flat.
 */
const PALETTE =
  "gray|zinc|slate|neutral|stone|orange|red|amber|yellow|green|emerald|sky|blue|indigo|violet|purple|pink|rose|teal|cyan|lime|fuchsia";
const UTILITY =
  "text|bg|border|divide|ring|decoration|fill|stroke|outline|from|to|via|shadow|caret|accent|placeholder";

const RAW_PALETTE = `-(?:${PALETTE})-[0-9]{2,3}\\b`;
const OLD_NAMES = [
  `\\b(?:${UTILITY})-(?:ink|hairline|hairline-strong|canvas|canvas-soft|surface-strong|surface-card|muted-soft|error|error-soft)\\b(?!-)`,
  "\\bfont-(?:heading|code|mono-data)\\b",
  "\\btext-body\\b",
  `\\b(?:${UTILITY})-primary-[0-9]{2,3}\\b`,
].join("|");
const GRADIENT = "\\bbg-(?:gradient|linear|radial|conic)-";

const rule = (pattern, message) => [
  { selector: `Literal[value=/${pattern}/]`, message },
  { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
];

export default {
  files: ["**/*.ts", "**/*.tsx"],
  rules: {
    "no-restricted-syntax": [
      "error",
      ...rule(
        RAW_PALETTE,
        "Raw palette step. Use a semantic or accent token from tokens.css (text-success, bg-muted, bg-amber-soft, …).",
      ),
      ...rule(
        OLD_NAMES,
        "This v1.1 class name was removed. Use the current token (text-foreground, border-border, bg-background-subtle, font-display, font-mono, bg-primary, text-danger).",
      ),
      ...rule(GRADIENT, "No gradients: fills are flat."),
    ],
  },
};
