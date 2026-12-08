"use client";

import { useStaffPermission } from "@datarango/auth";
import { ForumDashboard } from "@datarango/forum";
import { PageLayout } from "@datarango/ui";

import { Notice } from "@/components/people-ui";

/**
 * Every course discussion on the platform. Staff can step in anywhere and
 * override an instructor or organization; an override needs a reason, tells
 * the instructor, and can't be undone from the course side.
 */
export default function StaffDiscussionsPage() {
  const canView = useStaffPermission("learning:discussions:view");

  return (
    <PageLayout
      title="Discussions"
      subtitle="All course forums. Overrides need a reason and are final from the course side."
    >
      {canView ? (
        <ForumDashboard scope="staff" />
      ) : (
        <Notice
          title="You can't see discussions"
          body="This needs the learning:discussions:view permission."
        />
      )}
    </PageLayout>
  );
}
