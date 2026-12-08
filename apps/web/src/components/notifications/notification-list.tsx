"use client";

import { useState } from "react";

import { listParam, PageLayout, Tabs, TabsList, TabsTrigger, useListParams } from "@datarango/ui";

type Tab = "all" | "unread" | "read";
const TABS: Tab[] = ["all", "unread", "read"];

const TAB_LABELS: Record<Tab, string> = {
  all: "All",
  unread: "Unread",
  read: "Read",
};

export default function NotificationList() {
  const [activeTab] = useState<Tab>("all");

  const { params, set } = useListParams({
    tab: listParam.oneOf(TABS, activeTab),
    page: listParam.number(1),
    size: listParam.number(12),
  });
  const { tab } = params;

  return (
    <PageLayout title="Notifications" subtitle="">
      <Tabs value={tab} onValueChange={(next) => set({ tab: next as Tab })}>
        <TabsList>
          {TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {TAB_LABELS[value]}
              {value !== "all" && (
                <span className="text-foreground-subtle ml-1.5 font-mono text-xs">0</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </PageLayout>
  );
}
