"use client";

import { Suspense, useState } from "react";

import {
  listParam,
  Maybe,
  Notification,
  PageLayout,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  useListParams,
} from "@datarango/ui";

type Tab = "all" | "unread" | "read";
const TABS: Tab[] = ["all", "unread", "read"];

const TAB_LABELS: Record<Tab, string> = {
  all: "All",
  unread: "Unread",
  read: "Read",
};

export default function NotificationPage() {
  const [notification, setNotification] = useState<Maybe<Notification>>(null);
  const [activeTab, setActiveTab] = useState<Tab>("all");

  const { params, set } = useListParams({
    tab: listParam.oneOf(TABS, activeTab),
    page: listParam.number(1),
    size: listParam.number(12),
  });
  const { tab, page, size } = params;

  return (
    <Suspense fallback={<Skeleton skeleton="list" count={6} />}>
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
    </Suspense>
  );
}
