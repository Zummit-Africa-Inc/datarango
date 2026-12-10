import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isEnabledLocale,
  localeFromAcceptLanguage,
  type Locale,
} from "./config";

type Messages = Record<string, unknown>;

const load = async (locale: Locale): Promise<Messages> =>
  (await import(`../languages/${locale}.json`)).default as Messages;

/** English underneath, the chosen language on top: an untranslated key shows English, not a key path. */
const merge = (base: Messages, over: Messages): Messages => {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const under = out[key];
    out[key] =
      value && typeof value === "object" && under && typeof under === "object"
        ? merge(under as Messages, value as Messages)
        : value;
  }
  return out;
};

/**
 * next-intl's request config for every app: the cookie if it names a
 * supported language, else the browser's Accept-Language, else English.
 * Each app points its next-intl plugin at a file that re-exports this.
 */
export default getRequestConfig(async () => {
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  // A cookie for a language that has since been held back falls through to the browser.
  const locale: Locale = isEnabledLocale(cookie)
    ? cookie
    : localeFromAcceptLanguage((await headers()).get("accept-language"));

  const english = await load(DEFAULT_LOCALE);
  const messages = locale === DEFAULT_LOCALE ? english : merge(english, await load(locale));

  return { locale, messages };
});
