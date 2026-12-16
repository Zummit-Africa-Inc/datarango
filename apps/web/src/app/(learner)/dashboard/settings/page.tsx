"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { PageLayout, TabList, TabPanel, ThemeSelect } from "@datarango/ui";

import { NotificationPreferences } from "@/components/settings/notification-preferences";
import { NotificationInbox } from "@/components/settings/notification-inbox";
import { PasswordSection } from "@/components/settings/password-section";
import { SessionsSection } from "@/components/settings/sessions-section";
import { EmailStatus } from "@/components/settings/email-status";
import { ProfileForm } from "@/components/settings/profile-form";
import { MfaSection } from "@/components/settings/mfa-section";

const TABS = ["profile", "account", "appearance", "security", "billing", "notifications"] as const;

export default function SettingsPage() {
  const t = useTranslations("settings");
  const [activeTab, setActiveTab] = useState<string>("profile");
  const tabs = TABS.map((value) => ({ value, label: t(`tabs.${value}`) }));

  // ?tab=notifications is where every email's unsubscribe link lands. Read
  // after mount rather than with useSearchParams, which would need a Suspense
  // boundary around the whole page for static rendering.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab && (TABS as readonly string[]).includes(tab)) setActiveTab(tab);
  }, []);

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <div className="space-y-6">
        <TabList activeTab={activeTab} onTabChange={setActiveTab} tabs={tabs} />
        <div>
          {/*
            Both of these components existed and were imported by nothing, so
            the screens they implement were unreachable in the product while the
            build stayed green — MFA enrolment in particular. ESLint's
            unused-export finding is what surfaced it.
          */}
          <TabPanel selected={activeTab} value="profile">
            <ProfileForm />
          </TabPanel>
          <TabPanel selected={activeTab} value="account">
            <div className="space-y-6">
              <EmailStatus />
              <SessionsSection />
            </div>
          </TabPanel>
          <TabPanel selected={activeTab} value="appearance">
            <section className="border-hairline rounded-xs border p-5">
              <h2 className="text-base">{t("theme.title")}</h2>
              <p className="text-muted-foreground mt-1 text-sm">{t("theme.body")}</p>
              <ThemeSelect className="mt-4" />
            </section>
          </TabPanel>
          <TabPanel selected={activeTab} value="security">
            <div className="space-y-6">
              <PasswordSection />
              <MfaSection />
            </div>
          </TabPanel>
          <TabPanel selected={activeTab} value="billing">
            {/* No billing backend exists — economy's billing module has no
                subjects and no routes — so this says so plainly rather than
                rendering controls that would fail, or a fake plan. */}
            <div className="border-hairline bg-muted/40 rounded-xs border px-4 py-3 text-sm">
              <p className="text-ink font-medium">{t("billing.title")}</p>
              <p className="text-muted-foreground mt-1">{t("billing.body")}</p>
            </div>
          </TabPanel>
          <TabPanel selected={activeTab} value="notifications">
            <div className="space-y-6">
              <NotificationPreferences />
              <NotificationInbox />
            </div>
          </TabPanel>
        </div>
      </div>
    </PageLayout>
  );
}
