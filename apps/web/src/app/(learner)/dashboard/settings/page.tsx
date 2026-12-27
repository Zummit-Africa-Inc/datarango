"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useTranslations } from "next-intl";

import { PageLayout, SubTabs, TabList, TabPanel, ThemeSelect, useTabParam } from "@datarango/ui";

import { NotificationPreferences } from "@/components/settings/notification-preferences";
import { NotificationInbox } from "@/components/settings/notification-inbox";
import { PasswordSection } from "@/components/settings/password-section";
import { SessionsSection } from "@/components/settings/sessions-section";
import { DeleteAccountSection } from "@/components/settings/delete-account-section";
import { EmailStatus } from "@/components/settings/email-status";
import { ProfileForm } from "@/components/settings/profile-form";
import { MfaSection } from "@/components/settings/mfa-section";
import { BillingSettings } from "@/components/billing/billing-settings";
import { AiSettings } from "@/components/settings/ai-settings";

const TABS = [
  "profile",
  "account",
  "appearance",
  "security",
  "billing",
  "notifications",
  "ai",
] as const;

export default function SettingsPage() {
  const selfDeletion = useFlag(FLAGS.accountSelfDeletion);
  const t = useTranslations("settings");
  // ?tab=notifications is where every email's unsubscribe link lands; the
  // open tab stays in the URL, so a reload lands on it too.
  const [activeTab, setActiveTab] = useTabParam(TABS, "profile");
  const tabs = TABS.map((value) => ({ value, label: t(`tabs.${value}`) }));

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
              {selfDeletion && <DeleteAccountSection />}
            </div>
          </TabPanel>
          <TabPanel selected={activeTab} value="appearance">
            <section className="border-border rounded-xs border p-5">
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
            <BillingSettings />
          </TabPanel>
          <TabPanel selected={activeTab} value="notifications">
            {/* Preferences first: that is what the unsubscribe links promise. */}
            <SubTabs
              tabs={[
                {
                  value: "preferences",
                  label: t("prefs.title"),
                  content: <NotificationPreferences />,
                },
                { value: "inbox", label: t("inbox.title"), content: <NotificationInbox /> },
              ]}
            />
          </TabPanel>
          <TabPanel selected={activeTab} value="ai">
            <AiSettings />
          </TabPanel>
        </div>
      </div>
    </PageLayout>
  );
}
