"use client";

import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { usePathname } from "next/navigation";

import { useFlagCheck } from "@datarango/api";
import {
  createAuthClient,
  hasPermissionSomewhere,
  useActiveOrg,
  useAuthStatus,
  useUser,
} from "@datarango/auth";
import {
  AppShell,
  Loader,
  ORG_NAV,
  OrgSwitcher,
  applyBrandTheme,
  clearBrandTheme,
  filterNav,
  type Tenant,
} from "@datarango/ui";
import { Assistant } from "@datarango/assistant";

import { useRoleLabel } from "@/components/console-ui";
import { CreateFirstOrg } from "@/components/create-first-org";
import { SuspendedOrgGate } from "@/components/suspended-org";
import { useMyOrgs } from "@/hooks/orgs";

const auth = createAuthClient();

/**
 * Org-admin shell. Every hook runs before the first early return: hooks after a
 * conditional return change the hook order when the auth status flips, which
 * React reports as a crash ("This page couldn't load").
 */
export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("console.shell");
  const roleLabel = useRoleLabel();
  const status = useAuthStatus();
  const user = useUser();
  const { activeOrgId, membership, setOrgContext } = useActiveOrg();
  const { data: orgs, isLoading } = useMyOrgs({ enabled: status === "authenticated" });

  useEffect(() => {
    if (status === "guest") {
      // To this app's own sign-in page, not straight into the OIDC hand-off:
      // with an accounts session from another app (say the learner site),
      // authorize would sign the person in here without asking. The page
      // always asks, then hands over silently once they've signed in.
      const here = `${pathname}${window.location.search}`;
      window.location.assign(`/signin?returnTo=${encodeURIComponent(here)}`);
    }
  }, [status, pathname]);

  const tenants: Tenant[] = useMemo(
    () =>
      (orgs ?? []).map((o) => ({
        id: o.id,
        name: o.name,
        slug: o.slug,
        logoUrl: o.logoUrl ?? undefined,
        brandColor: o.primaryColor ?? undefined,
      })),
    [orgs],
  );

  // Land on the org a link names (`?org=`, from creating one), or on the first
  // when nothing (or a stale org) is selected.
  useEffect(() => {
    if (!orgs || orgs.length === 0) return;
    const url = new URL(window.location.href);
    const linked = url.searchParams.get("org");
    if (linked) {
      // Used once, so switching org afterwards and reloading keeps the switch.
      url.searchParams.delete("org");
      window.history.replaceState(window.history.state, "", url);
      if (orgs.some((o) => o.id === linked)) {
        setOrgContext(linked);
        return;
      }
    }
    if (!activeOrgId || !orgs.some((o) => o.id === activeOrgId)) {
      setOrgContext(orgs[0]!.id);
    }
  }, [orgs, activeOrgId, setOrgContext]);

  // The active org's colors replace the app's. Applied before paint, and
  // remembered so the next load can apply them before React starts (see the
  // boot script in the root layout). An org without colors clears them.
  const activeOrg = orgs?.find((o) => o.id === activeOrgId);
  useLayoutEffect(() => {
    if (!orgs) return;
    applyBrandTheme(activeOrg?.id ?? null, {
      primaryColor: activeOrg?.primaryColor,
      secondaryColor: activeOrg?.secondaryColor,
    });
  }, [orgs, activeOrg?.id, activeOrg?.primaryColor, activeOrg?.secondaryColor]);

  const flagOn = useFlagCheck();
  const nav = useMemo(
    // "Somewhere": a policy granting e.g. course management on a few courses
    // still shows Courses; the server lists only the courses it covers.
    () =>
      filterNav(ORG_NAV, (permission) => hasPermissionSomewhere(membership, permission), flagOn),
    [membership, flagOn],
  );

  if (status !== "authenticated" || isLoading || !orgs) {
    return <Loader />;
  }

  if (orgs.length === 0) {
    return <CreateFirstOrg />;
  }

  const activeTenant = tenants.find((t) => t.id === activeOrgId) ?? tenants[0]!;

  return (
    <>
      <AppShell
        nav={nav}
        homeHref="/overview"
        product={t("product")}
        orgSwitcher={(collapsed) => (
          <OrgSwitcher
            collapsed={collapsed}
            current={activeTenant}
            tenants={tenants}
            onChange={(t) => setOrgContext(t.id)}
          />
        )}
        overviewPaths={["/overview"]}
        greeting={{ title: activeTenant.name, subtitle: t("subtitle") }}
        searchPlaceholder={t("search")}
        user={{
          name: user?.name ?? "…",
          email: user?.email ?? "",
          avatarUrl: user?.avatarUrl,
          role: membership ? roleLabel(membership.role) : undefined,
        }}
        onSignOut={() => {
          clearBrandTheme();
          return auth.signOut("/signin");
        }}
      >
        <SuspendedOrgGate>{children}</SuspendedOrgGate>
      </AppShell>
      <Assistant
        app="console"
        canManageOrgAi={hasPermissionSomewhere(membership, "org.settings.manage")}
        user={user}
      />
    </>
  );
}
