"use client";

import { useActiveOrg, usePermission } from "@datarango/auth";
import { ForumBaseContext, ForumDashboard, forumBase } from "@datarango/forum";
import { EmptyState, PageLayout } from "@datarango/ui";
import { MessagesSquare } from "lucide-react";

/**
 * Discussions on the organization's own courses. The org-scoped routes are
 * what make its course managers moderators there.
 */
export default function OrgDiscussionsPage() {
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.courses.manage");

  return (
    <PageLayout
      title="Discussions"
      subtitle="Conversations on your organization's courses. Every moderation step needs a reason the learner sees."
    >
      {canManage && activeOrgId ? (
        <ForumBaseContext.Provider value={forumBase(activeOrgId)}>
          <ForumDashboard scope="org" />
        </ForumBaseContext.Provider>
      ) : (
        <EmptyState
          icon={MessagesSquare}
          title="You can't moderate discussions here"
          hint="This needs permission to manage the organization's courses."
        />
      )}
    </PageLayout>
  );
}
