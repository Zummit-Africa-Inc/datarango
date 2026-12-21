import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";

import { fontVariables } from "@datarango/ui/fonts";
import { localeDirection } from "@datarango/ui/i18n";

import { SITE_URL } from "@/lib/site-url";
import { Providers } from "@/providers";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Datarango — Learn data by running it",
    template: "%s · Datarango",
  },
  description:
    "Interactive courses, real Jupyter notebooks, datasets and live competitions — for individuals, teams and schools.",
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
