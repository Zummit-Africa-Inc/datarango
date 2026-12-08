"use client";

import { Suspense } from "react";

import NotificationList from "@/components/notifications/notification-list";
import { Skeleton } from "@datarango/ui";

export default function NotificationPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="list" count={6} />}>
      <NotificationList />
    </Suspense>
  );
}
