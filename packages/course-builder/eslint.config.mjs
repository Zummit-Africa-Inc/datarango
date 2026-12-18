import base from "@datarango/config/eslint/base.mjs";
import { i18n } from "@datarango/config/eslint/i18n.mjs";

// Moved from studio, English-only for now: untranslated text warns until it is translated.
export default [...base, i18n("warn")];
