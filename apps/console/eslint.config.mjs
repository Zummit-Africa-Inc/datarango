import next from "@datarango/config/eslint/next.mjs";
import { i18n } from "@datarango/config/eslint/i18n.mjs";

// Fully translated: untranslated text is an error here, not a warning.
export default [...next, i18n("error")];
