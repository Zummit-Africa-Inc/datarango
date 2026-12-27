"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";

import { createAuthClient, useActiveOrg, useMemberships, useUser } from "@datarango/auth";
import { AppShell, DropdownMenuCheckboxItem, LEARNER_NAV } from "@datarango/ui";
import { NotificationBell, useNotificationToasts } from "@datarango/realtime";
import { Assistant } from "@datarango/assistant";
import { TokenBalance } from "@/components/token-balance";

const auth = createAuthClient();

/**
 * Learner shell. Route protection lives in the proxy (`/dashboard/*`), so there
 * is no auth gate here. Org members can switch the app into their org context
 * from the account menu.
 */
export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const session = useUser();
  const memberships = useMemberships();
  const { activeOrgId, setOrgContext } = useActiveOrg();

  useNotificationToasts();

  // Time of day is only known in the browser; computing it after mount keeps
  // the server render and the first client render identical.
  const t = useTranslations("learnerShell");
  const [greeting, setGreeting] = useState<"welcome" | "morning" | "afternoon" | "evening">(
    "welcome",
  );
  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening");
  }, []);

  const primaryOrg = memberships[0];

  return (
    <>
      <AppShell
        nav={LEARNER_NAV}
        homeHref="/dashboard"
        overviewPaths={["/dashboard"]}
        greeting={{
          title: t(`greeting.${greeting}`, { name: session?.name?.split(" ")[0] ?? t("learner") }),
          subtitle: t("subtitle"),
        }}
        searchPlaceholder={t("search")}
        onSearch={(q) => router.push(`/dashboard/search?q=${encodeURIComponent(q)}`)}
        topBarActions={
          <>
            <TokenBalance />
            <NotificationBell />
          </>
        }
        user={{
          name: session?.name ?? "…",
          email: session?.email ?? "",
          avatarUrl: session?.avatarUrl,
          role: activeOrgId && primaryOrg ? primaryOrg.orgName : t("role"),
        }}
        settingsHref="/dashboard/settings"
        items={
          primaryOrg ? (
            <DropdownMenuCheckboxItem
              checked={activeOrgId === primaryOrg.orgId}
              onCheckedChange={(checked) => setOrgContext(checked ? primaryOrg.orgId : null)}
            >
              <Building2 />
              {t("orgView", { org: primaryOrg.orgName })}
            </DropdownMenuCheckboxItem>
          ) : undefined
        }
        onSignOut={() => auth.signOut()}
      >
        {children}
      </AppShell>
      <Assistant app="web" user={session} />
    </>
  );
}
