import type { Metadata } from "next";

import { BRAND_BOOT_SCRIPT } from "@datarango/ui/brand-theme";
import { fontVariables } from "@datarango/ui/fonts";
import "./globals.css";

import { Providers } from "@/providers";

export const metadata: Metadata = {
  title: {
    default: "Datarango Console",
    template: "%s · Datarango Console",
  },
  description: "Organization dashboard — members, assignments, progress, billing.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies the org's remembered brand colors before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: BRAND_BOOT_SCRIPT }} />
      </head>
      <body className={fontVariables}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
