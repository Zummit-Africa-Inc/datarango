import base from "@datarango/config/eslint/base.mjs";
import { i18n } from "@datarango/config/eslint/i18n.mjs";

// Fully translated: untranslated text is an error, as in the other shared packages.
export default [...base, i18n("error")];
