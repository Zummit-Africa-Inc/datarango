import type en from "../languages/en.json";
import type { Locale } from "./config";

/**
 * Ties next-intl to our dictionary: every `t("…")` key is checked against
 * English (the complete file), and `useLocale()` returns our `Locale`.
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof en;
  }
}
