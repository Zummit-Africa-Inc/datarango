import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";

import { BRAND_BOOT_SCRIPT } from "@datarango/ui/brand-theme";
import { fontVariables } from "@datarango/ui/fonts";
import { localeDirection } from "@datarango/ui/i18n";
import "./globals.css";

import { Providers } from "@/providers";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations("console.meta");
  return {
    title: { default: t("title"), template: t("template", { page: "%s" }) },
    description: t("description"),
    // A signed-in workspace: nothing here belongs in search results.
    robots: { index: false, follow: false },
  };
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} dir={localeDirection(locale)} suppressHydrationWarning>
      <head>
        {/* Applies the org's remembered brand colors before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: BRAND_BOOT_SCRIPT }} />
      </head>
      <body className={fontVariables}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
