import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";

import { fontVariables } from "@datarango/ui/fonts";
import { localeDirection } from "@datarango/ui/i18n";
import "./globals.css";

import { Providers } from "@/providers";

export const metadata: Metadata = {
  title: {
    default: "Datarango Studio",
    template: "%s · Datarango Studio",
  },
  description: "Creator studio — courses, quizzes, notebook exercises, analytics.",
  // A signed-in workspace: nothing here belongs in search results.
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} dir={localeDirection(locale)} suppressHydrationWarning>
      <body className={fontVariables}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
