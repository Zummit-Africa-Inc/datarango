"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PageLayout, cn } from "@datarango/ui";

const TABS = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/security", label: "Sign-in & sessions" },
  { href: "/settings/notifications", label: "Notifications" },
];

/** Your own account. Everyone has these pages; no permission is needed. */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <PageLayout title="Settings" subtitle="Your own staff account.">
      <nav aria-label="Settings" className="border-hairline mb-6 flex gap-4 border-b">
        {TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 px-1 pb-2 text-sm",
                active
                  ? "border-primary text-ink font-medium"
                  : "text-muted-foreground hover:text-ink border-transparent",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </PageLayout>
  );
}
