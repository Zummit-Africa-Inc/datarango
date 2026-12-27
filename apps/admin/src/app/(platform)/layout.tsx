"use client";

import { useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";

import { useAuthStatus, useIsStaff, useUser } from "@datarango/auth";
import { ADMIN_NAV, AppShell, Loader, filterNav, withNavBadges } from "@datarango/ui";
import { Assistant } from "@datarango/assistant";

import { AttentionBell } from "@/components/attention-bell";
import { useStaffAttention } from "@/hooks/attention";
import { signOut } from "@/lib/sign-out";

/** Staff shell. A non-staff session (which accounts shouldn't issue here) gets an explanation, not the app. */
export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const status = useAuthStatus();
  const user = useUser();
  const isStaff = useIsStaff();

  const permissions = user?.staffPermissions;
  // Work waiting on this person, only for queues they may act on: a badge on
  // the queue's nav item and a list behind the top bar's bell.
  const attention = useStaffAttention();
  const nav = useMemo(
    () =>
      withNavBadges(
        filterNav(ADMIN_NAV, (p) => (permissions as string[] | undefined)?.includes(p) ?? false),
        Object.fromEntries(attention.items.map((i) => [i.href, i.count])),
      ),
    [permissions, attention.items],
  );

  useEffect(() => {
    if (status === "guest") {
      // To this app's own sign-in page, not straight into the OIDC hand-off:
      // with an accounts session from another app (say the learner site),
      // authorize would sign the person in here without asking. The page
      // always asks, then hands over silently once they've signed in.
      window.location.assign(`/signin?returnTo=${encodeURIComponent(pathname)}`);
    }
  }, [status, pathname]);

  if (status !== "authenticated") {
    return <Loader />;
  }

  if (!isStaff) {
    return (
      <div className="bg-background flex h-screen items-center justify-center p-6">
        <div className="border-border bg-card max-w-md rounded-lg border px-6 py-10 text-center">
          <p className="font-display text-foreground text-lg font-semibold">
            This area is for Datarango staff
          </p>
          <p className="text-foreground-muted mt-2 text-sm">
            You&apos;re signed in as {user?.email}, which isn&apos;t a staff account. Staff accounts
            are separate from learner accounts and are created by invitation.
          </p>
          <button
            className="text-primary mt-4 text-sm underline-offset-4 hover:underline"
            onClick={signOut}
            type="button"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell
        nav={nav}
        homeHref="/overview"
        product="Admin"
        overviewPaths={["/overview"]}
        greeting={{ title: "Platform overview", subtitle: "Everything across Datarango" }}
        searchPlaceholder="Search admin…"
        user={{
          name: user?.name ?? "…",
          email: user?.email ?? "",
          avatarUrl: user?.avatarUrl,
          role: "Staff",
        }}
        settingsHref="/settings/profile"
        onSignOut={signOut}
        topBarActions={<AttentionBell items={attention.items} total={attention.total} />}
      >
        {children}
      </AppShell>
      <Assistant app="admin" user={user} />
    </>
  );
}
