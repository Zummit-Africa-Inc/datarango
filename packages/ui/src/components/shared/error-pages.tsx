"use client";

import { Compass, RotateCw, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";

import { ACCENT_CLASSES, type AccentToken } from "../../config/accents";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isEnabledLocale,
  localeDirection,
  localeFromAcceptLanguage,
  type Locale,
} from "../../i18n/config";
import type en from "../../languages/en.json";
import { cn } from "../../lib";
import { Button } from "../ui/button";
import { Logo } from "./logo";

type ErrorPageMessages = (typeof en)["errorPage"];

const StatePage = ({
  accent,
  actions,
  hint,
  icon: Icon,
  title,
}: {
  accent: AccentToken;
  actions: ReactNode;
  hint: string;
  icon: LucideIcon;
  title: string;
}) => (
  <main
    id="main"
    className="bg-background text-foreground flex min-h-dvh flex-col items-center justify-center gap-10 px-6 py-12"
  >
    <Logo />
    <div className="flex flex-col items-center gap-3 text-center">
      <span
        className={cn(
          "mb-1 inline-flex size-14 items-center justify-center rounded-full",
          ACCENT_CLASSES[accent].soft,
        )}
      >
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <h1 className="font-display text-foreground text-2xl font-semibold">{title}</h1>
      <p className="text-foreground-muted max-w-sm text-sm">{hint}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">{actions}</div>
    </div>
  </main>
);

/**
 * The whole-page "not found", for an app's `not-found.tsx`: what happened in
 * one line, and a way back to the app's home.
 */
export const NotFoundPage = ({ homeHref }: { homeHref: string }) => {
  const t = useTranslations("errorPage");
  return (
    <StatePage
      accent="violet"
      icon={Compass}
      title={t("notFound.title")}
      hint={t("notFound.hint")}
      actions={
        <Button asChild>
          <Link href={homeHref}>{t("home")}</Link>
        </Button>
      }
    />
  );
};

/**
 * The whole-page error, for an app's `error.tsx`. It never takes the error:
 * people get a plain sentence and a retry, not a message or a stack trace
 * written for whoever is debugging. The way home is a full page load, so
 * whatever state broke the page is thrown away with it.
 */
export const ErrorPage = ({ homeHref, reset }: { homeHref: string; reset: () => void }) => {
  const t = useTranslations("errorPage");
  return (
    <StatePage
      accent="rose"
      icon={TriangleAlert}
      title={t("error.title")}
      hint={t("error.hint")}
      actions={
        <>
          <Button onClick={reset}>
            <RotateCw aria-hidden="true" />
            {t("error.retry")}
          </Button>
          <Button asChild variant="outline">
            <a href={homeHref}>{t("home")}</a>
          </Button>
        </>
      }
    />
  );
};

/**
 * The last resort, shown only when not even the dictionary can be fetched
 * (the network is usually what failed). Everywhere else the text comes from
 * the language files.
 */
const UNTRANSLATED: ErrorPageMessages = {
  notFound: { title: "Page not found", hint: "This page doesn't exist, or it has moved." },
  error: {
    title: "Something went wrong",
    hint: "This page couldn't be shown. Try again, or come back in a little while.",
    retry: "Try again",
  },
  home: "Back to home",
};

/** The reader's language without the server: their cookie, then their browser. */
const browserLocale = (): Locale => {
  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${LOCALE_COOKIE}=`))
    ?.slice(LOCALE_COOKIE.length + 1);
  return isEnabledLocale(cookie) ? cookie : localeFromAcceptLanguage(navigator.languages.join(","));
};

/**
 * The document for an app's `global-error.tsx`, which replaces the root
 * layout and so has no translation provider, theme or session. It finds the
 * reader's language itself and fetches that dictionary on demand, which keeps
 * the language files out of every page's bundle.
 */
export const GlobalErrorPage = ({
  className,
  homeHref,
  reset,
}: Pick<ComponentProps<"body">, "className"> & { homeHref: string; reset: () => void }) => {
  const [loaded, setLoaded] = useState<{ locale: Locale; messages: ErrorPageMessages } | null>(
    null,
  );

  useEffect(() => {
    let current = true;
    const locale = browserLocale();
    (import(`../../languages/${locale}.json`) as Promise<{ default: typeof en }>).then(
      (file) => current && setLoaded({ locale, messages: file.default.errorPage }),
      () => current && setLoaded({ locale: DEFAULT_LOCALE, messages: UNTRANSLATED }),
    );
    return () => {
      current = false;
    };
  }, []);

  const locale = loaded?.locale ?? DEFAULT_LOCALE;

  return (
    <html lang={locale} dir={localeDirection(locale)}>
      <body className={className}>
        {loaded && (
          <NextIntlClientProvider
            locale={loaded.locale}
            messages={{ errorPage: loaded.messages }}
            timeZone="UTC"
          >
            <ErrorPage homeHref={homeHref} reset={reset} />
          </NextIntlClientProvider>
        )}
      </body>
    </html>
  );
};
