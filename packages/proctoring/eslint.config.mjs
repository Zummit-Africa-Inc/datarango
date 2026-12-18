import base from "@datarango/config/eslint/base.mjs";
import { i18n } from "@datarango/config/eslint/i18n.mjs";

// Fully translated: untranslated text is an error here, not a warning.
export default [...base, i18n("error")];
