"use client";

import { Suspense } from "react";

import { Loader, PageLayout, TabList, TabPanel, listParam, useListParams } from "@datarango/ui";

import {
  AudiencePanel,
  EconomySettingsForm,
  ModerationPanel,
  PublicProfileForm,
} from "@/components/settings/creator-sections";
import { EmailStatus } from "@/components/settings/email-status";
import { MfaSection } from "@/components/settings/mfa-section";
import { PasswordSection } from "@/components/settings/password-section";
import { ProfileForm } from "@/components/settings/profile-form";
import { SessionsSection } from "@/components/settings/sessions-section";

const TABS = [
  { label: "Personal", value: "personal" },
  { label: "Public profile", value: "public" },
  { label: "Audience", value: "audience" },
  { label: "Economy", value: "economy" },
  { label: "Moderation", value: "moderation" },
  { label: "Security", value: "security" },
] as const;

type Tab = (typeof TABS)[number]["value"];

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loader />}>
      <Settings />
    </Suspense>
  );
}

const Settings = () => {
  const { params, set } = useListParams({
    tab: listParam.oneOf(
      TABS.map((t) => t.value),
      "personal",
    ),
  });
  const tab = params.tab as Tab;

  return (
    <PageLayout
      title="Settings"
      subtitle="Your account, your creator page, and how your courses are run."
    >
      <div className="space-y-6">
        <TabList activeTab={tab} onTabChange={(t) => set({ tab: t as Tab })} tabs={[...TABS]} />
        <TabPanel selected={tab} value="personal">
          <div className="grid gap-6 xl:grid-cols-2">
            <ProfileForm />
            <EmailStatus />
          </div>
        </TabPanel>
        <TabPanel selected={tab} value="public">
          <PublicProfileForm />
        </TabPanel>
        <TabPanel selected={tab} value="audience">
          <AudiencePanel />
        </TabPanel>
        <TabPanel selected={tab} value="economy">
          <EconomySettingsForm />
        </TabPanel>
        <TabPanel selected={tab} value="moderation">
          <ModerationPanel />
        </TabPanel>
        <TabPanel selected={tab} value="security">
          <div className="grid gap-6 xl:grid-cols-2">
            <PasswordSection />
            <MfaSection />
            <div className="xl:col-span-2">
              <SessionsSection />
            </div>
          </div>
        </TabPanel>
      </div>
    </PageLayout>
  );
};
