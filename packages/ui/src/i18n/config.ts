import type {} from "./next-intl";
/**
 * The languages Datarango ships in. Safe for client and server: no Next.js
 * server APIs here (those live in `./request`).
 *
 * The chosen language is a cookie, not a URL prefix, so every app keeps its
 * routes and a switch is a cookie write plus a refresh.
 */
import type { useTranslations } from "next-intl";

/** A translator from next-intl's `useTranslations`, for passing to helpers. */
export type UseTranslations = ReturnType<typeof useTranslations>;

/** Every language with a dictionary in `languages/`, offered or not. */
export const LOCALES = ["en", "fr", "pt", "es", "sw", "ar", "de"] as const;

export type Locale = (typeof LOCALES)[number];

/**
 * The languages people can choose. A language can have a complete
 * dictionary and still wait here for review: Arabic is translated but held
 * back until a native speaker has checked it. Add it to enable it.
 */
export const ENABLED_LOCALES: readonly Locale[] = ["en", "fr", "pt", "es", "sw", "ar", "de"];

export const DEFAULT_LOCALE: Locale = "en";

/** next-intl's conventional cookie name. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Each language in its own name, which is how people look for theirs. */
export const LOCALE_LABEL: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  pt: "Português",
  es: "Español",
  sw: "Kiswahili",
  ar: "العربية",
  de: "Deutsch",
};

const RTL: readonly Locale[] = ["ar"];

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (LOCALES as readonly string[]).includes(value);

/** A language people may use right now: dictionary present and enabled. */
export const isEnabledLocale = (value: unknown): value is Locale =>
  isLocale(value) && ENABLED_LOCALES.includes(value);

export const localeDirection = (locale: string): "ltr" | "rtl" =>
  RTL.includes(locale as Locale) ? "rtl" : "ltr";

/**
 * The best supported match for an Accept-Language header ("fr-CA,fr;q=0.9,en;q=0.8"),
 * by quality then order; the default when nothing matches.
 */
export const localeFromAcceptLanguage = (header: string | null | undefined): Locale => {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(",")
    .map((part, i) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { base: tag.toLowerCase().split("-")[0], q: q ? Number(q.split("=")[1]) || 0 : 1, i };
    })
    .sort((a, b) => b.q - a.q || a.i - b.i);
  return ranked.map((r) => r.base).find(isEnabledLocale) ?? DEFAULT_LOCALE;
};

/** Writes the language cookie for a year. The caller refreshes to re-render. */
export const writeLocaleCookie = (locale: Locale) => {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
};
