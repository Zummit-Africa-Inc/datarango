"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { useConsent } from "@datarango/ui";

import { startAnalytics, stopAnalytics, trackPage } from "@/lib/analytics";

const SETTLE_MS = 500;

/** Measures page views while the visitor allows analytics cookies, and not before. */
export const GoogleAnalytics = ({ id }: { id: string }) => {
  const pathname = usePathname();
  const allowed = useConsent("analytics");

  useEffect(() => {
    if (!allowed) return;
    startAnalytics(id);
    return () => stopAnalytics(id);
  }, [allowed, id]);

  useEffect(() => {
    if (!allowed) return;
    // Next.js sets the new page's title just after it shows the page. Waiting
    // also skips pages that only redirect.
    const timer = window.setTimeout(trackPage, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [allowed, pathname]);

  return null;
};
